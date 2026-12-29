const mongoose = require('mongoose');

const Model = mongoose.model('Invoice');
const ProductModel = mongoose.model('Product');

const { calculate } = require('@/helpers');
const { increaseBySettingKey } = require('@/middlewares/settings');
const stockService = require('@/services/stockService');
const schema = require('./schemaValidate');

import type { Request, Response } from 'express';
import type { AuthenticatedRequest } from '@/types/common';

const create = async (req: Request, res: Response) => {
  const { error, value } = schema.validate(req.body);
  if (error) {
    const { details } = error;
    return res.status(400).json({
      success: false,
      result: null,
      message: details[0]?.message,
    });
  }

  const {
    items = [],
    taxRate = 0,
    discount = 0,
    status = 'draft',
    isGuest = false,
    client,
    notes,
    currency,
    date,
    expiredDate,
  } = value;

  const clientId = typeof client === 'object' && client ? client._id : client;
  if (!isGuest && (!clientId || !mongoose.Types.ObjectId.isValid(clientId))) {
    return res.status(400).json({
      success: false,
      result: null,
      message: 'A valid client is required',
    });
  }

  const invoiceDate = date ? new Date(date) : new Date();
  const invoiceExpiredDate = expiredDate
    ? new Date(expiredDate)
    : new Date(invoiceDate.getTime() + 30 * 24 * 60 * 60 * 1000);
  if (invoiceExpiredDate < invoiceDate) {
    return res.status(400).json({
      success: false,
      result: null,
      message: 'Due date cannot be earlier than invoice date',
    });
  }

  const NON_STOCK_STATUSES = ['cancelled', 'refunded'];

  // default
  let subTotal = 0;
  let taxTotal = 0;
  let total = 0;

  const processedItems = [];
  const qtyByProduct = new Map<string, { quantity: number; name: string }>();

  // Calculate the items array with subTotal, total, taxTotal and resolve products
  for (const item of items) {
    let itemName = item.itemName || '';
    let price = item.price;
    let productSnapshot = null;
    let productId = null;

    // Resolve selected product: auto-fill name/price from product and snapshot it
    const productRef = item.product?._id || item.product;
    if (productRef) {
      if (!mongoose.Types.ObjectId.isValid(productRef)) {
        return res.status(400).json({
          success: false,
          result: null,
          message: `Invalid product ID for "${itemName}"`,
        });
      }
      const product = await ProductModel.findOne({ _id: productRef, removed: false }).exec();
      if (!product) {
        return res.status(400).json({
          success: false,
          result: null,
          message: `Product not found: ${itemName}`,
        });
      }
      productId = product._id;
      itemName = itemName || product.name;
      price = item.price !== undefined && item.price !== null ? item.price : product.price;
      productSnapshot = { name: product.name, price: product.price };

      const key = productId.toString();
      const prev = qtyByProduct.get(key);
      qtyByProduct.set(key, {
        quantity: (prev?.quantity || 0) + item.quantity,
        name: product.name,
      });
    }

    const quantity = item.quantity;
    const itemTotal = calculate.multiply(quantity, price);

    processedItems.push({
      product: productId,
      productSnapshot,
      itemName,
      description: item.description || '',
      quantity,
      price,
      total: itemTotal,
    });

    subTotal = calculate.add(subTotal, itemTotal);
  }

  taxTotal = calculate.multiply(subTotal, taxRate / 100);
  total = calculate.add(subTotal, taxTotal);

  if (discount > total) {
    return res.status(400).json({
      success: false,
      result: null,
      message: 'Discount cannot exceed invoice total',
    });
  }

  // Overselling protection on aggregated quantities per product before saving.
  if (!NON_STOCK_STATUSES.includes(status)) {
    for (const [productId, { quantity, name }] of qtyByProduct.entries()) {
      const productCheck = await ProductModel.findOne({ _id: productId, removed: false }).exec();
      if (!productCheck) {
        return res.status(400).json({
          success: false,
          result: null,
          message: `Product not found: ${name}`,
        });
      }
      if (productCheck.trackStock) {
        const available =
          (productCheck.stockQuantity || 0) - (productCheck.reservedQuantity || 0);
        if (available < quantity && !productCheck.allowBackorder) {
          return res.status(400).json({
            success: false,
            result: null,
            message: `Insufficient stock for "${name}". Available: ${available}, Requested: ${quantity}`,
          });
        }
      }
    }
  }

  const paymentStatus = calculate.sub(total, discount) <= 0 ? 'paid' : 'unpaid';

  // Atomically reserve the next invoice number BEFORE saving so concurrent
  // requests can never collide on the same number.
  const invoiceNumberSetting = await increaseBySettingKey({
    settingKey: 'last_invoice_number',
  });
  let nextInvoiceNumber = Number(invoiceNumberSetting);
  if (!Number.isFinite(nextInvoiceNumber) || nextInvoiceNumber <= 0) {
    const latest = await Model.findOne({}).sort({ number: -1 }).select('number').lean().exec();
    nextInvoiceNumber = (Number(latest?.number) || 0) + 1;
  }
  const currentYear = invoiceDate.getFullYear();

  const invoicePayload: Record<string, unknown> = {
    isGuest,
    ...(isGuest ? {} : { client: clientId }),
    status,
    notes: notes || '',
    taxRate,
    discount,
    subTotal,
    taxTotal,
    total,
    items: processedItems,
    paymentStatus,
    credit: 0,
    createdBy: (req as AuthenticatedRequest).admin?._id,
    number: nextInvoiceNumber,
    year: currentYear,
    date: invoiceDate,
    expiredDate: invoiceExpiredDate,
  };
  if (currency) invoicePayload.currency = currency;

  // Creating a new document in the collection
  const result = await new Model(invoicePayload).save();
  const fileId = 'invoice-' + result._id + '.pdf';
  const updateResult = await Model.findOneAndUpdate(
    { _id: result._id },
    { pdf: fileId },
    { new: true }
  ).exec();

  // Reserve (draft) or deduct (active non-cancelled/refunded) stock atomically.
  // Roll back the invoice and any already-applied stock mutations on failure.
  if (!NON_STOCK_STATUSES.includes(status)) {
    const applied: Array<{ productId: string; quantity: number; reserved: boolean }> = [];
    try {
      for (const [productId, { quantity }] of qtyByProduct.entries()) {
        const movementNotes = `Stock for invoice ${result.number || result._id}`;
        if (status === 'draft') {
          await stockService.reserveStock({
            productId,
            quantity,
            reference: result._id.toString(),
            referenceModel: 'Invoice',
            notes: `${movementNotes} (reserved)`,
            createdBy: (req as AuthenticatedRequest).admin?._id,
          });
          applied.push({ productId, quantity, reserved: true });
        } else {
          await stockService.deductStock({
            productId,
            quantity,
            reference: result._id.toString(),
            referenceModel: 'Invoice',
            notes: movementNotes,
            createdBy: (req as AuthenticatedRequest).admin?._id,
          });
          applied.push({ productId, quantity, reserved: false });
        }
      }
    } catch (stockError: unknown) {
      for (const entry of applied) {
        try {
          if (entry.reserved) {
            await stockService.releaseStock({
              productId: entry.productId,
              quantity: entry.quantity,
              reference: result._id.toString(),
              referenceModel: 'Invoice',
              notes: 'Invoice create rollback (release reservation)',
              createdBy: (req as AuthenticatedRequest).admin?._id,
            });
          } else {
            await stockService.restoreStock({
              productId: entry.productId,
              quantity: entry.quantity,
              reference: result._id.toString(),
              referenceModel: 'Invoice',
              notes: 'Invoice create rollback (restore stock)',
              createdBy: (req as AuthenticatedRequest).admin?._id,
            });
          }
        } catch (rollbackErr) {
          console.error('Invoice create stock rollback failed:', rollbackErr);
        }
      }
      await Model.deleteOne({ _id: result._id }).exec();
      const err = stockError as { message?: string; code?: string };
      return res.status(err?.code === 'INSUFFICIENT_STOCK' ? 400 : 500).json({
        success: false,
        result: null,
        message: err?.message || 'Failed to update stock for invoice',
      });
    }
  }

  // Returning successfull response
  return res.status(200).json({
    success: true,
    result: updateResult,
    message: 'Invoice created successfully',
  });
};

module.exports = create;

export {};
