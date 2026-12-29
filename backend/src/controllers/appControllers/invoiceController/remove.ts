const mongoose = require('mongoose');

const Model = mongoose.model('Invoice');
const ModelPayment = mongoose.model('Payment');
const stockService = require('@/services/stockService');

const resolveProductRef = (item: { product?: { _id: string } | string }) => {
  const ref = item.product;
  return typeof ref === 'object' && ref ? ref._id : ref;
};

import type { Request, Response } from 'express';
import type { AuthenticatedRequest } from '@/types/common';

const remove = async (req: Request, res: Response) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({
      success: false,
      result: null,
      message: 'Invalid invoice ID',
    });
  }

  const deletedInvoice = await Model.findOneAndUpdate(
    {
      _id: req.params.id,
      removed: false,
    },
    {
      $set: {
        removed: true,
        updated: new Date(),
      },
    }
  ).exec();

  if (!deletedInvoice) {
    return res.status(404).json({
      success: false,
      result: null,
      message: 'Invoice not found',
    });
  }

  // Reverse stock based on the invoice status at deletion time.
  // Cancelled/refunded invoices already released/restored their stock.
  // Draft invoices reserved stock (release it); active invoices deducted stock (restore it).
  if (!['cancelled', 'refunded'].includes(deletedInvoice.status)) {
    const items = deletedInvoice.items || [];
    for (const item of items) {
      const productRef = resolveProductRef(item);
      if (productRef && item.quantity) {
        try {
          if (deletedInvoice.status === 'draft') {
            await stockService.releaseStock({
              productId: productRef,
              quantity: item.quantity,
              reference: deletedInvoice._id.toString(),
              referenceModel: 'Invoice',
              notes: `Stock reservation released (invoice deleted) ${deletedInvoice.number || deletedInvoice._id}`,
              createdBy: (req as AuthenticatedRequest).admin?._id,
            });
          } else {
            await stockService.restoreStock({
              productId: productRef,
              quantity: item.quantity,
              reference: deletedInvoice._id.toString(),
              referenceModel: 'Invoice',
              notes: `Stock restored (invoice deleted) ${deletedInvoice.number || deletedInvoice._id}`,
              createdBy: (req as AuthenticatedRequest).admin?._id,
            });
          }
        } catch (error: unknown) {
          const err = error as { message?: string };
          console.error('Stock reversal failed on invoice delete:', err?.message);
        }
      }
    }
  }

  await ModelPayment.updateMany(
    { invoice: deletedInvoice._id, removed: false },
    { $set: { removed: true, updated: new Date() } }
  );
  return res.status(200).json({
    success: true,
    result: deletedInvoice,
    message: 'Invoice deleted successfully',
  });
};

module.exports = remove;

export {};
