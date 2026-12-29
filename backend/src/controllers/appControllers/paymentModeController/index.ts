const mongoose = require('mongoose');
const Model = mongoose.model('PaymentMode');
const createCRUDController = require('@/controllers/middlewaresControllers/createCRUDController');
const methods = createCRUDController('PaymentMode');

delete methods['delete'];

import type { Request, Response } from 'express';

methods.create = async (req: Request, res: Response) => {
  const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
  const description = typeof req.body.description === 'string' ? req.body.description.trim() : '';
  const enabled = req.body.enabled !== undefined ? Boolean(req.body.enabled) : true;
  const requestedDefault = Boolean(req.body.isDefault);

  if (!name) {
    return res.status(400).json({
      success: false,
      result: null,
      message: 'Payment mode name is required',
    });
  }
  if (!description) {
    return res.status(400).json({
      success: false,
      result: null,
      message: 'Payment mode description is required',
    });
  }

  const existingDefaultCount = await Model.countDocuments({
    removed: false,
    enabled: true,
    isDefault: true,
  });

  const shouldBeDefault = enabled && (requestedDefault || existingDefaultCount < 1);
  if (shouldBeDefault) {
    await Model.updateMany({ removed: false }, { $set: { isDefault: false } });
  }

  const result = await new Model({
    name,
    description,
    enabled,
    isDefault: shouldBeDefault,
  }).save();

  return res.status(200).json({
    success: true,
    result,
    message: 'payment mode created successfully',
  });
};

methods.delete = async (req: Request, res: Response) => {
  return res.status(403).json({
    success: false,
    result: null,
    message: "you can't delete payment mode after it has been created",
  });
};

methods.update = async (req: Request, res: Response) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({
      success: false,
      result: null,
      message: 'Invalid payment mode ID',
    });
  }

  const paymentMode = await Model.findOne({ _id: id, removed: false }).exec();
  if (!paymentMode) {
    return res.status(404).json({
      success: false,
      result: null,
      message: 'Payment mode not found',
    });
  }

  const updates: Record<string, unknown> = {};
  if (req.body.name !== undefined) {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    if (!name) {
      return res.status(400).json({
        success: false,
        result: null,
        message: 'Payment mode name is required',
      });
    }
    updates.name = name;
  }
  if (req.body.description !== undefined) {
    updates.description = typeof req.body.description === 'string' ? req.body.description.trim() : '';
  }

  const nextEnabled =
    req.body.enabled !== undefined ? Boolean(req.body.enabled) : Boolean(paymentMode.enabled);
  let nextDefault =
    req.body.isDefault !== undefined ? Boolean(req.body.isDefault) : Boolean(paymentMode.isDefault);

  // Prevent disabling the last enabled payment mode.
  if (!nextEnabled && paymentMode.enabled) {
    const otherEnabledCount = await Model.countDocuments({
      _id: { $ne: id },
      removed: false,
      enabled: true,
    });
    if (otherEnabledCount < 1) {
      return res.status(422).json({
        success: false,
        result: null,
        message: 'You cannot disable the paymentMode because it is the only enabled one',
      });
    }
  }

  // Disabled payment mode can never be the default.
  if (!nextEnabled) {
    nextDefault = false;
  }

  // Turning off default on the current default (or disabling it): promote another enabled mode.
  if (paymentMode.isDefault && !nextDefault) {
    const promoted = await Model.findOneAndUpdate(
      { _id: { $ne: id }, removed: false, enabled: true },
      { $set: { isDefault: true } },
      { new: true }
    ).exec();
    if (!promoted) {
      return res.status(422).json({
        success: false,
        result: null,
        message: 'You cannot unset default on the only enabled payment mode',
      });
    }
  }

  // Setting this payment mode as default: clear default flag on all others.
  if (nextDefault && nextEnabled) {
    await Model.updateMany({ _id: { $ne: id }, removed: false }, { $set: { isDefault: false } });
  }

  updates.enabled = nextEnabled;
  updates.isDefault = nextDefault;

  const result = await Model.findOneAndUpdate(
    { _id: id, removed: false },
    { $set: updates },
    { new: true, runValidators: true }
  ).exec();

  return res.status(200).json({
    success: true,
    message: 'paymentMode updated successfully',
    result,
  });
};

module.exports = methods;

export {};
