const mongoose = require('mongoose');
const Model = mongoose.model('Taxes');
const createCRUDController = require('@/controllers/middlewaresControllers/createCRUDController');
const methods = createCRUDController('Taxes');

delete methods['delete'];

import type { Request, Response } from 'express';

methods.create = async (req: Request, res: Response) => {
  const taxName = typeof req.body.taxName === 'string' ? req.body.taxName.trim() : '';
  const taxValue = Number(req.body.taxValue);
  const enabled = req.body.enabled !== undefined ? Boolean(req.body.enabled) : true;
  const requestedDefault = Boolean(req.body.isDefault);

  if (!taxName) {
    return res.status(400).json({
      success: false,
      result: null,
      message: 'Tax name is required',
    });
  }
  if (!Number.isFinite(taxValue) || taxValue < 0 || taxValue > 100) {
    return res.status(400).json({
      success: false,
      result: null,
      message: 'Tax value must be a number between 0 and 100',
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
    taxName,
    taxValue,
    enabled,
    isDefault: shouldBeDefault,
  }).save();

  return res.status(200).json({
    success: true,
    result,
    message: 'Tax created successfully',
  });
};

methods.delete = async (req: Request, res: Response) => {
  return res.status(403).json({
    success: false,
    result: null,
    message: "you can't delete tax after it has been created",
  });
};

methods.update = async (req: Request, res: Response) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({
      success: false,
      result: null,
      message: 'Invalid tax ID',
    });
  }

  const tax = await Model.findOne({ _id: id, removed: false }).exec();
  if (!tax) {
    return res.status(404).json({
      success: false,
      result: null,
      message: 'Tax not found',
    });
  }

  const updates: Record<string, unknown> = {};
  if (req.body.taxName !== undefined) {
    const taxName = typeof req.body.taxName === 'string' ? req.body.taxName.trim() : '';
    if (!taxName) {
      return res.status(400).json({ success: false, result: null, message: 'Tax name is required' });
    }
    updates.taxName = taxName;
  }
  if (req.body.taxValue !== undefined) {
    const taxValue = Number(req.body.taxValue);
    if (!Number.isFinite(taxValue) || taxValue < 0 || taxValue > 100) {
      return res.status(400).json({
        success: false,
        result: null,
        message: 'Tax value must be a number between 0 and 100',
      });
    }
    updates.taxValue = taxValue;
  }

  const nextEnabled = req.body.enabled !== undefined ? Boolean(req.body.enabled) : Boolean(tax.enabled);
  let nextDefault = req.body.isDefault !== undefined ? Boolean(req.body.isDefault) : Boolean(tax.isDefault);

  // Prevent disabling the last enabled tax.
  if (!nextEnabled && tax.enabled) {
    const otherEnabledCount = await Model.countDocuments({
      _id: { $ne: id },
      removed: false,
      enabled: true,
    });
    if (otherEnabledCount < 1) {
      return res.status(422).json({
        success: false,
        result: null,
        message: 'You cannot disable the tax because it is the only enabled one',
      });
    }
  }

  // Disabled tax can never be the default.
  if (!nextEnabled) {
    nextDefault = false;
  }

  // Turning off default on the current default (or disabling it): promote another enabled tax.
  if (tax.isDefault && !nextDefault) {
    const promoted = await Model.findOneAndUpdate(
      { _id: { $ne: id }, removed: false, enabled: true },
      { $set: { isDefault: true } },
      { new: true }
    ).exec();
    if (!promoted) {
      return res.status(422).json({
        success: false,
        result: null,
        message: 'You cannot unset default on the only enabled tax',
      });
    }
  }

  // Setting this tax as default: clear default flag on all other taxes.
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
    message: 'Tax updated successfully',
    result,
  });
};

module.exports = methods;

export {};
