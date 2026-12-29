const mongoose = require('mongoose');

const Model = mongoose.model('Payment');
const Invoice = mongoose.model('Invoice');

const { calculate } = require('@/helpers');
const { increaseBySettingKey } = require('@/middlewares/settings');

import type { Request, Response } from 'express';
import type { AuthenticatedRequest } from '@/types/common';

const NON_PAYABLE_STATUSES = ['draft', 'cancelled', 'refunded'];

const create = async (req: Request, res: Response) => {
  const amountValue = Number(req.body.amount);
  if (!Number.isFinite(amountValue) || amountValue <= 0) {
    return res.status(400).json({
      success: false,
      result: null,
      message: 'Payment amount must be a positive number greater than 0',
    });
  }

  const invoiceId =
    typeof req.body.invoice === 'object' && req.body.invoice
      ? req.body.invoice._id
      : req.body.invoice;
  if (!invoiceId || !mongoose.Types.ObjectId.isValid(invoiceId)) {
    return res.status(400).json({
      success: false,
      result: null,
      message: 'A valid invoice ID is required',
    });
  }

  const currentInvoice = await Invoice.findOne({
    _id: invoiceId,
    removed: false,
  }).exec();

  if (!currentInvoice) {
    return res.status(404).json({
      success: false,
      result: null,
      message: 'Invoice not found',
    });
  }

  if (NON_PAYABLE_STATUSES.includes(currentInvoice.status)) {
    return res.status(400).json({
      success: false,
      result: null,
      message: `Cannot record payment on a ${currentInvoice.status} invoice`,
    });
  }

  const previousTotal = Number(currentInvoice.total || 0);
  const previousDiscount = Number(currentInvoice.discount || 0);
  const previousCredit = Number(currentInvoice.credit || 0);
  const totalDue = Math.max(0, calculate.sub(previousTotal, previousDiscount));
  const maxAmount = Math.max(0, calculate.sub(totalDue, previousCredit));

  if (amountValue > maxAmount + 0.005) {
    return res.status(400).json({
      success: false,
      result: null,
      message: `The Max Amount you can add is ${maxAmount}`,
    });
  }

  const rawPaymentMode =
    typeof req.body.paymentMode === 'object' && req.body.paymentMode
      ? req.body.paymentMode._id
      : req.body.paymentMode;
  if (rawPaymentMode && !mongoose.Types.ObjectId.isValid(rawPaymentMode)) {
    return res.status(400).json({
      success: false,
      result: null,
      message: 'Invalid payment mode ID',
    });
  }

  const isGuest = Boolean(currentInvoice.isGuest);
  const clientId =
    currentInvoice.client?._id ||
    currentInvoice.client ||
    (typeof req.body.client === 'object' && req.body.client ? req.body.client._id : req.body.client);
  if (!isGuest && (!clientId || !mongoose.Types.ObjectId.isValid(clientId))) {
    return res.status(400).json({
      success: false,
      result: null,
      message: 'Invoice has no valid client assigned',
    });
  }

  // Atomically generate payment number server-side.
  const counter = await increaseBySettingKey({ settingKey: 'last_payment_number' });
  let nextPaymentNumber = Number(counter);
  if (!Number.isFinite(nextPaymentNumber) || nextPaymentNumber <= 0) {
    const latest = await Model.findOne({}).sort({ number: -1 }).select('number').lean().exec();
    nextPaymentNumber = (Number(latest?.number) || 0) + 1;
  }

  // Atomically reserve payment capacity on the invoice BEFORE creating the Payment doc.
  // Prevents concurrent overpayment races even without replica-set transactions.
  const reservedInvoice = await Invoice.findOneAndUpdate(
    {
      _id: invoiceId,
      removed: false,
      status: { $nin: NON_PAYABLE_STATUSES },
      $expr: {
        $lte: [
          { $add: [{ $ifNull: ['$credit', 0] }, amountValue] },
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
      $inc: { credit: amountValue },
      $set: { updated: new Date() },
    },
    { new: true }
  ).exec();

  if (!reservedInvoice) {
    return res.status(409).json({
      success: false,
      result: null,
      message: 'Payment exceeds remaining invoice balance or invoice was updated concurrently',
    });
  }

  let createdPayment: any = null;
  try {
    createdPayment = await Model.create({
      createdBy: (req as AuthenticatedRequest).admin?._id,
      number: nextPaymentNumber,
      isGuest,
      ...(isGuest ? {} : { client: clientId }),
      invoice: invoiceId,
      ...(rawPaymentMode ? { paymentMode: rawPaymentMode } : {}),
      date: req.body.date ? new Date(req.body.date) : new Date(),
      amount: amountValue,
      currency: currentInvoice.currency || 'USD',
      ref: typeof req.body.ref === 'string' ? req.body.ref.trim() : '',
      description: typeof req.body.description === 'string' ? req.body.description.trim() : '',
    });
  } catch (createErr) {
    // Roll back the reserved credit on the invoice if payment persistence fails.
    await Invoice.findOneAndUpdate(
      { _id: invoiceId },
      [
        {
          $set: {
            credit: { $max: [0, { $subtract: [{ $ifNull: ['$credit', 0] }, amountValue] }] },
            updated: new Date(),
          },
        },
      ]
    ).exec();
    throw createErr;
  }

  const fileId = 'payment-' + createdPayment._id + '.pdf';
  const updatePath = await Model.findOneAndUpdate(
    { _id: createdPayment._id.toString(), removed: false },
    { $set: { pdf: fileId } },
    { new: true }
  ).exec();

  const updatedTotalDue = Math.max(
    0,
    calculate.sub(Number(reservedInvoice.total || 0), Number(reservedInvoice.discount || 0))
  );
  const newCredit = Number(reservedInvoice.credit || 0);
  const paymentStatus =
    Math.abs(calculate.sub(updatedTotalDue, newCredit)) < 0.005 || newCredit >= updatedTotalDue
      ? 'paid'
      : newCredit > 0
      ? 'partially'
      : 'unpaid';

  await Invoice.findOneAndUpdate(
    { _id: invoiceId, removed: false },
    {
      $push: { payment: createdPayment._id.toString() },
      $set: { paymentStatus, updated: new Date() },
    },
    { new: true }
  ).exec();

  return res.status(200).json({
    success: true,
    result: updatePath,
    message: 'Payment Invoice created successfully',
  });
};

module.exports = create;

export {};
