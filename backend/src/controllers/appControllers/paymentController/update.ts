const mongoose = require('mongoose');

const Model = mongoose.model('Payment');
const Invoice = mongoose.model('Invoice');

const { calculate } = require('@/helpers');

import type { Request, Response } from 'express';

const update = async (req: Request, res: Response) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({
      success: false,
      result: null,
      message: 'Invalid payment ID',
    });
  }

  const currentAmount = Number(req.body.amount);
  if (!Number.isFinite(currentAmount) || currentAmount <= 0) {
    return res.status(400).json({
      success: false,
      result: null,
      message: 'Payment amount must be a positive number greater than 0',
    });
  }

  const previousPayment = await Model.findOne({
    _id: req.params.id,
    removed: false,
  }).exec();

  if (!previousPayment || !previousPayment.invoice) {
    return res.status(404).json({
      success: false,
      result: null,
      message: 'Payment or associated invoice not found',
    });
  }

  const invoiceId = previousPayment.invoice._id || previousPayment.invoice;
  const currentInvoice = await Invoice.findOne({ _id: invoiceId, removed: false }).exec();
  if (!currentInvoice) {
    return res.status(404).json({
      success: false,
      result: null,
      message: 'Associated invoice not found',
    });
  }

  const previousAmount = Number(previousPayment.amount || 0);
  const changedAmount = calculate.sub(currentAmount, previousAmount);

  // Atomically apply the credit delta on the invoice with an overpayment guard.
  let updatedInvoice: any = null;
  if (changedAmount > 0) {
    updatedInvoice = await Invoice.findOneAndUpdate(
      {
        _id: invoiceId,
        removed: false,
        $expr: {
          $lte: [
            { $add: [{ $ifNull: ['$credit', 0] }, changedAmount] },
            {
              $add: [
                { $max: [0, { $subtract: ['$total', { $ifNull: ['$discount', 0] }] }] },
                0.005,
              ],
            },
          ],
        },
      },
      {
        $inc: { credit: changedAmount },
        $set: { updated: new Date() },
      },
      { new: true }
    ).exec();

    if (!updatedInvoice) {
      const totalDue = Math.max(
        0,
        calculate.sub(Number(currentInvoice.total || 0), Number(currentInvoice.discount || 0))
      );
      const maxAllowed = Math.max(
        0,
        calculate.add(calculate.sub(totalDue, Number(currentInvoice.credit || 0)), previousAmount)
      );
      return res.status(400).json({
        success: false,
        result: null,
        message: `The Max Amount you can add is ${maxAllowed}`,
      });
    }
  } else {
    updatedInvoice = await Invoice.findOneAndUpdate(
      { _id: invoiceId, removed: false },
      [
        {
          $set: {
            credit: {
              $max: [0, { $add: [{ $ifNull: ['$credit', 0] }, changedAmount] }],
            },
            updated: new Date(),
          },
        },
      ],
      { new: true }
    ).exec();
  }

  const updatedDate = new Date();
  const updates: Record<string, unknown> = {
    amount: currentAmount,
    updated: updatedDate,
  };
  if (req.body.date) updates.date = new Date(req.body.date);
  if (req.body.paymentMode) {
    const pmId =
      typeof req.body.paymentMode === 'object' ? req.body.paymentMode._id : req.body.paymentMode;
    if (!mongoose.Types.ObjectId.isValid(pmId)) {
      return res.status(400).json({
        success: false,
        result: null,
        message: 'Invalid payment mode ID',
      });
    }
    updates.paymentMode = pmId;
  }
  if (req.body.ref !== undefined) updates.ref = String(req.body.ref || '').trim();
  if (req.body.description !== undefined) {
    updates.description = String(req.body.description || '').trim();
  }

  const result = await Model.findOneAndUpdate(
    { _id: req.params.id, removed: false },
    { $set: updates },
    { new: true }
  ).exec();

  if (!result) {
    // Roll back credit delta if payment disappeared concurrently.
    await Invoice.findOneAndUpdate(
      { _id: invoiceId },
      [
        {
          $set: {
            credit: { $max: [0, { $subtract: [{ $ifNull: ['$credit', 0] }, changedAmount] }] },
            updated: new Date(),
          },
        },
      ]
    ).exec();
    return res.status(404).json({
      success: false,
      result: null,
      message: 'Payment not found',
    });
  }

  const totalDue = Math.max(
    0,
    calculate.sub(Number(updatedInvoice.total || 0), Number(updatedInvoice.discount || 0))
  );
  const newCredit = Number(updatedInvoice.credit || 0);
  const paymentStatus =
    Math.abs(calculate.sub(totalDue, newCredit)) < 0.005 || newCredit >= totalDue
      ? 'paid'
      : newCredit > 0
      ? 'partially'
      : 'unpaid';

  await Invoice.findOneAndUpdate(
    { _id: invoiceId, removed: false },
    { $set: { paymentStatus, updated: updatedDate } }
  ).exec();

  return res.status(200).json({
    success: true,
    result,
    message: 'Successfully updated the Payment ',
  });
};

module.exports = update;

export {};
