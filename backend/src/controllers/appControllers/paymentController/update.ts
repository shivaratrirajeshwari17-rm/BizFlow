const mongoose = require('mongoose');

const Model = mongoose.model('Payment');
const Invoice = mongoose.model('Invoice');
const custom = require('@/controllers/pdfController');

const { calculate } = require('@/helpers');

import type { Request, Response } from 'express';

const update = async (req: Request, res: Response) => {
  const currentAmount = Number(req.body.amount);
  if (!Number.isFinite(currentAmount) || currentAmount <= 0) {
    return res.status(400).json({
      success: false,
      result: null,
      message: 'Payment amount must be a positive number greater than 0',
    });
  }
  // Find document by id and updates with the required fields
  const previousPayment = await Model.findOne({
    _id: req.params.id,
    removed: false,
  });

  if (!previousPayment || !previousPayment.invoice) {
    return res.status(404).json({
      success: false,
      result: null,
      message: 'Payment or associated invoice not found',
    });
  }

  const previousAmount = Number(previousPayment.amount || 0);
  const total = Number(previousPayment.invoice.total || 0);
  const discount = Number(previousPayment.invoice.discount || 0);
  const previousCredit = Number(previousPayment.invoice.credit || 0);

  const changedAmount = calculate.sub(currentAmount, previousAmount);
  const maxAmount = calculate.sub(total, calculate.add(discount, previousCredit));

  if (changedAmount > maxAmount) {
    return res.status(400).json({
      success: false,
      result: null,
      message: `The Max Amount you can add is ${calculate.add(maxAmount, previousAmount)}`,
      error: `The Max Amount you can add is ${calculate.add(maxAmount, previousAmount)}`,
    });
  }

  const totalDue = calculate.sub(total, discount);
  const newCredit = calculate.add(previousCredit, changedAmount);
  let paymentStatus =
    totalDue === newCredit
      ? 'paid'
      : newCredit > 0
      ? 'partially'
      : 'unpaid';

  const updatedDate = new Date();
  const updates = {
    number: req.body.number,
    date: req.body.date,
    amount: currentAmount,
    paymentMode: req.body.paymentMode,
    ref: req.body.ref,
    description: req.body.description,
    updated: updatedDate,
  };

  const result = await Model.findOneAndUpdate(
    { _id: req.params.id, removed: false },
    { $set: updates },
    {
      new: true, // return the new result instead of the old one
    }
  ).exec();

  const updateInvoice = await Invoice.findOneAndUpdate(
    { _id: result.invoice._id.toString() },
    {
      $inc: { credit: changedAmount },
      $set: {
        paymentStatus: paymentStatus,
      },
    },
    {
      new: true, // return the new result instead of the old one
    }
  ).exec();

  return res.status(200).json({
    success: true,
    result,
    message: 'Successfully updated the Payment ',
  });
};

module.exports = update;

export {};
