const mongoose = require('mongoose');

const Model = mongoose.model('Payment');
const Invoice = mongoose.model('Invoice');
const { calculate } = require('@/helpers');

import type { Request, Response } from 'express';

const remove = async (req: Request, res: Response) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({
      success: false,
      result: null,
      message: 'Invalid payment ID',
    });
  }

  const now = new Date();
  // Atomically mark removed so concurrent deletes cannot double-subtract credit.
  const result = await Model.findOneAndUpdate(
    { _id: req.params.id, removed: false },
    { $set: { removed: true, updated: now } },
    { new: false }
  ).exec();

  if (!result) {
    return res.status(404).json({
      success: false,
      result: null,
      message: 'No document found ',
    });
  }

  const paymentId = result._id;
  const previousAmount = Number(result.amount || 0);
  const invoiceDoc = result.invoice;

  if (invoiceDoc) {
    const invoiceId = invoiceDoc.id || invoiceDoc._id || invoiceDoc;
    const updatedInvoice = await Invoice.findOneAndUpdate(
      { _id: invoiceId, removed: false },
      [
        {
          $set: {
            credit: {
              $max: [0, { $subtract: [{ $ifNull: ['$credit', 0] }, previousAmount] }],
            },
            payment: {
              $filter: {
                input: { $ifNull: ['$payment', []] },
                as: 'pid',
                cond: { $ne: ['$$pid', paymentId] },
              },
            },
            updated: now,
          },
        },
      ],
      { new: true }
    ).exec();

    if (updatedInvoice) {
      const totalDue = Math.max(
        0,
        calculate.sub(Number(updatedInvoice.total || 0), Number(updatedInvoice.discount || 0))
      );
      const nextCredit = Number(updatedInvoice.credit || 0);
      const paymentStatus =
        Math.abs(calculate.sub(totalDue, nextCredit)) < 0.005 || nextCredit >= totalDue
          ? 'paid'
          : nextCredit > 0
          ? 'partially'
          : 'unpaid';

      await Invoice.findOneAndUpdate(
        { _id: invoiceId, removed: false },
        { $set: { paymentStatus, updated: now } }
      ).exec();
    }
  }

  return res.status(200).json({
    success: true,
    result,
    message: 'Successfully Deleted the document ',
  });
};
module.exports = remove;

export {};
