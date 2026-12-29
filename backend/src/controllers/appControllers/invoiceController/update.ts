const mongoose = require('mongoose');

const Model = mongoose.model('Invoice');
const ProductModel = mongoose.model('Product');

const custom = require('@/controllers/pdfController');

const { calculate } = require('@/helpers');
const stockService = require('@/services/stockService');
const schema = require('./schemaValidate');

const resolveProductRef = (item: { product?: { _id: string } | string }) => {
  const ref = item.product;
  return typeof ref === 'object' && ref ? ref._id : ref;
};

import type { Request, Response } from 'express';
import type { AuthenticatedRequest } from '@/types/common';

const update = async (req: Request, res: Response) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({
      success: false,
      result: null,
      message: 'Invalid invoice ID',
    });
  }

  const { error, value } = schema.validate(req.body);
  if (error) {
    const { details } = error;
    return res.status(400).json({
      success: false,
      result: null,
      message: details[0]?.message,
    });
  }

  const previousInvoice = await Model.findOne({
    _id: req.params.id,
    removed: false,
  });

  if (!previousInvoice) {
    return res.status(404).json({
      success: false,
      result: null,
      message: 'No document found ',
    });
  }

  const NON_STOCK_STATUSES = ['cancelled', 'refunded'];
  const credit = Number(previousInvoice.credit || 0);
  const previousStatus = previousInvoice.status;
  const newStatus = value.status || previousStatus;

  const { items = [], taxRate = 0, discount = 0, notes, date, expiredDate, client, isGuest } = value;

  if (items.length === 0) {
    return res.status(400).json({
      success: false,
      result: null,
      message: 'Items cannot be empty',
    });
  }

  // default
  let subTotal = 0;
  let taxTotal = 0;
  let total = 0;

  const processedItems = [];
  const newQtyByProduct = new Map<string, { quantity: number; name: string }>();

  // Calculate the items array with subTotal, total, taxTotal and resolve products
  for (const item of items) {
    const quantity = item.quantity;
    let itemName = item.itemName || '';
    let price = item.price;
    let productSnapshot = null;
    let productId = null;

    // Resolve selected product: auto-fill name/price from product and snapshot it
    const productRef = resolveProductRef(item);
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
      const prev = newQtyByProduct.get(key);
      newQtyByProduct.set(key, {
        quantity: (prev?.quantity || 0) + quantity,
        name: product.name,
      });
    }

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

  const totalDue = Math.max(0, calculate.sub(total, discount));
  if (credit > totalDue + 0.005) {
    return res.status(400).json({
      success: false,
      result: null,
      message: `Invoice total due (${totalDue}) cannot be less than recorded payments (${credit})`,
    });
  }

  // Aggregate previous product quantities so we can validate net stock needs before mutating DB.
  const oldQtyByProduct = new Map<string, number>();
  for (const oldItem of previousInvoice.items || []) {
    const oldProductRef = resolveProductRef(oldItem);
    if (oldProductRef && oldItem.quantity) {
      const key = oldProductRef.toString();
      oldQtyByProduct.set(key, (oldQtyByProduct.get(key) || 0) + Number(oldItem.quantity));
    }
  }

  const wasNonStock = NON_STOCK_STATUSES.includes(previousStatus);
  const willBeNonStock = NON_STOCK_STATUSES.includes(newStatus);
  const wasDraft = previousStatus === 'draft';
  const willBeDraft = newStatus === 'draft';

  // Validate sufficient available stock for any net increase before updating the invoice.
  if (!willBeNonStock) {
    for (const [productId, { quantity: newQty, name }] of newQtyByProduct.entries()) {
      const oldQty = wasNonStock ? 0 : oldQtyByProduct.get(productId) || 0;
      const additionalNeeded = newQty - oldQty;
      if (additionalNeeded > 0) {
        const productCheck = await ProductModel.findOne({ _id: productId, removed: false }).exec();
        if (!productCheck) {
          return res.status(400).json({
            success: false,
            result: null,
            message: `Product not found: ${name}`,
          });
        }
        if (productCheck.trackStock && !productCheck.allowBackorder) {
          const available =
            (productCheck.stockQuantity || 0) - (productCheck.reservedQuantity || 0);
          if (available < additionalNeeded) {
            return res.status(400).json({
              success: false,
              result: null,
              message: `Insufficient stock for "${name}". Available: ${available}, Additional needed: ${additionalNeeded}`,
            });
          }
        }
      }
    }
  }

  const invoiceDate = date ? new Date(date) : previousInvoice.date;
  const invoiceExpiredDate = expiredDate ? new Date(expiredDate) : previousInvoice.expiredDate;
  if (invoiceExpiredDate && invoiceDate && invoiceExpiredDate < invoiceDate) {
    return res.status(400).json({
      success: false,
      result: null,
      message: 'Due date cannot be earlier than invoice date',
    });
  }

  const paymentStatus =
    Math.abs(calculate.sub(totalDue, credit)) < 0.005
      ? 'paid'
      : credit > 0
      ? 'partially'
      : 'unpaid';

  const updateSet: Record<string, unknown> = {
    status: newStatus,
    items: processedItems,
    taxRate,
    discount,
    subTotal,
    taxTotal,
    total,
    paymentStatus,
    pdf: 'invoice-' + req.params.id + '.pdf',
    date: invoiceDate,
    expiredDate: invoiceExpiredDate,
    updated: new Date(),
  };
  if (notes !== undefined) updateSet.notes = notes;
  if (isGuest !== undefined) updateSet.isGuest = isGuest;
  if (client !== undefined) {
    const clientId = typeof client === 'object' && client ? client._id : client;
    if (clientId && mongoose.Types.ObjectId.isValid(clientId)) {
      updateSet.client = clientId;
    }
  }

  // Guard update with expected previous status so concurrent updates cannot double-reverse stock.
  const result = await Model.findOneAndUpdate(
    { _id: req.params.id, removed: false, status: previousStatus },
    { $set: updateSet },
    { new: true }
  ).exec();

  if (!result) {
    return res.status(409).json({
      success: false,
      result: null,
      message: 'Invoice was modified concurrently. Please refresh and try again.',
    });
  }

  const adminId = (req as AuthenticatedRequest).admin?._id;
  const refId = previousInvoice._id.toString();
  const invLabel = result.number || refId;

  // Apply stock changes only if the invoice had or will have stock impact.
  // 1) Reverse previous stock actions (unless previously cancelled/refunded).
  if (!wasNonStock) {
    for (const [oldProductId, oldQty] of oldQtyByProduct.entries()) {
      if (wasDraft) {
        await stockService.releaseStock({
          productId: oldProductId,
          quantity: oldQty,
          reference: refId,
          referenceModel: 'Invoice',
          notes: `Stock reservation released (invoice update) ${invLabel}`,
          createdBy: adminId,
        });
      } else {
        await stockService.restoreStock({
          productId: oldProductId,
          quantity: oldQty,
          reference: refId,
          referenceModel: 'Invoice',
          notes: `Stock restored (invoice update) ${invLabel}`,
          createdBy: adminId,
        });
      }
    }
  }

  // 2) Apply new stock actions (unless transitioning to cancelled/refunded).
  if (!willBeNonStock) {
    for (const [newProductId, { quantity: newQty }] of newQtyByProduct.entries()) {
      const movementNotes = `Stock for invoice ${invLabel}`;
      if (willBeDraft) {
        await stockService.reserveStock({
          productId: newProductId,
          quantity: newQty,
          reference: refId,
          referenceModel: 'Invoice',
          notes: `${movementNotes} (reserved)`,
          createdBy: adminId,
        });
      } else {
        await stockService.deductStock({
          productId: newProductId,
          quantity: newQty,
          reference: refId,
          referenceModel: 'Invoice',
          notes: movementNotes,
          createdBy: adminId,
        });
      }
    }
  }

  // Returning successfull response
  return res.status(200).json({
    success: true,
    result,
    message: 'we update this document ',
  });
};

module.exports = update;

export {};
