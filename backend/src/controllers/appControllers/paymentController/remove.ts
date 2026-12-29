const mongoose = require('mongoose');

const Model = mongoose.model('Payment');
const Invoice = mongoose.model('Invoice');

import type { Request, Response } from 'express';

const remove = async (req: Request, res: Response) => {
  // Find document by id and updates with the required fields
  const previousPayment = await Model.findOne({
    _id: req.params.id,
    removed: false,
  });

  if (!previousPayment) {
    return res.status(404).json({
      success: false,
      result: null,
      message: 'No document found ',
    });
  }

  const { _id: paymentId, amount: previousAmount } = previousPayment;
  const invoiceDoc = previousPayment.invoice;

  // Find the document by id and delete it
  let updates = {
    removed: true,
  };
  const result = await Model.findOneAndUpdate(
    { _id: req.params.id, removed: false },
    { $set: updates },
    {
      new: true,
    }
  ).exec();

  if (invoiceDoc) {
    const invoiceId = invoiceDoc.id || invoiceDoc._id;
    const total = Number(invoiceDoc.total || 0);
    const discount = Number(invoiceDoc.discount || 0);
    const previousCredit = Number(invoiceDoc.credit || 0);
    const nextCredit = Math.max(0, previousCredit - Number(previousAmount || 0));

    let paymentStatus =
      total - discount === nextCredit
        ? 'paid'
        : nextCredit > 0
        ? 'partially'
        : 'unpaid';

    await Invoice.findOneAndUpdate(
      { _id: invoiceId },
      {
        $pull: {
          payment: paymentId,
        },
        $set: {
          credit: nextCredit,
          paymentStatus: paymentStatus,
        },
      },
      {
        new: true,
      }
    ).exec();
  }

  return res.status(200).json({
    success: true,
    result,
    message: 'Successfully Deleted the document ',
  });
};
module.exports = remove;

export {};
