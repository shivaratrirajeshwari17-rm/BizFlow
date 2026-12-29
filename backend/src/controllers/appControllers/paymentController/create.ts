const mongoose = require('mongoose');

const Model = mongoose.model('Payment');
const Invoice = mongoose.model('Invoice');
const custom = require('@/controllers/pdfController');

const { calculate } = require('@/helpers');

import type { Request, Response } from 'express';
import type { AuthenticatedRequest } from '@/types/common';

const create = async (req: Request, res: Response) => {
  const amountValue = Number(req.body.amount);
  if (!Number.isFinite(amountValue) || amountValue <= 0) {
    return res.status(400).json({
      success: false,
      result: null,
      message: 'Payment amount must be a positive number greater than 0',
    });
  }

  if (!req.body.invoice) {
    return res.status(400).json({
      success: false,
      result: null,
      message: 'Invoice ID is required',
    });
  }

  const currentInvoice = await Invoice.findOne({
    _id: req.body.invoice,
    removed: false,
  });

  if (!currentInvoice) {
    return res.status(404).json({
      success: false,
      result: null,
      message: 'Invoice not found',
    });
  }

  const previousTotal = Number(currentInvoice.total || 0);
  const previousDiscount = Number(currentInvoice.discount || 0);
  const previousCredit = Number(currentInvoice.credit || 0);

  const maxAmount = calculate.sub(calculate.sub(previousTotal, previousDiscount), previousCredit);

  if (amountValue > maxAmount) {
    return res.status(400).json({
      success: false,
      result: null,
      message: `The Max Amount you can add is ${maxAmount}`,
    });
  }
  req.body['amount'] = amountValue;
  req.body['createdBy'] = (req as AuthenticatedRequest).admin?._id;
  if (!req.body.client && currentInvoice.client) {
    req.body['client'] = currentInvoice.client._id || currentInvoice.client;
  }

  const result = await Model.create(req.body);

  const fileId = 'payment-' + result._id + '.pdf';
  const updatePath = await Model.findOneAndUpdate(
    {
      _id: result._id.toString(),
      removed: false,
    },
    { pdf: fileId },
    {
      new: true,
    }
  ).exec();

  const { _id: paymentId, amount } = result;
  const totalDue = calculate.sub(previousTotal, previousDiscount);
  const newCredit = calculate.add(previousCredit, amount);

  let paymentStatus =
    totalDue === newCredit
      ? 'paid'
      : newCredit > 0
      ? 'partially'
      : 'unpaid';

  await Invoice.findOneAndUpdate(
    { _id: req.body.invoice },
    {
      $push: { payment: paymentId.toString() },
      $inc: { credit: amount },
      $set: { paymentStatus: paymentStatus },
    },
    {
      new: true,
      runValidators: true,
    }
  ).exec();

  return res.status(200).json({
    success: true,
    result: updatePath,
    message: 'Payment Invoice created successfully',
  });
};

module.exports = create;

export {};
