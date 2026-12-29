const mongoose = require('mongoose');

const Model = mongoose.model('Setting');

import type { Request, Response } from 'express';

const updateManySetting = async (req: Request, res: Response) => {
  // req/body = [{settingKey:"",settingValue}]
  let settingsHasError = false;
  const updateDataArray = [];
  const { settings } = req.body;
  if (!Array.isArray(settings)) {
    return res.status(400).json({
      success: false,
      result: null,
      message: 'Settings must be an array',
    });
  }

  for (const setting of settings) {
    if (
      !setting ||
      typeof setting !== 'object' ||
      !Object.prototype.hasOwnProperty.call(setting, 'settingKey') ||
      !Object.prototype.hasOwnProperty.call(setting, 'settingValue') ||
      typeof setting.settingKey !== 'string' ||
      !setting.settingKey.trim()
    ) {
      settingsHasError = true;
      break;
    }

    const { settingKey, settingValue } = setting;

    updateDataArray.push({
      updateOne: {
        filter: { settingKey: settingKey.trim(), removed: false, isPrivate: false },
        update: { $set: { settingValue } },
      },
    });
  }

  if (settingsHasError) {
    return res.status(400).json({
      success: false,
      result: null,
      message: 'Settings provided has Error',
    });
  }
  if (updateDataArray.length === 0) {
    return res.status(400).json({
      success: false,
      result: null,
      message: 'No settings provided ',
    });
  }
  const result = await Model.bulkWrite(updateDataArray);

  const matched = result ? (result.matchedCount ?? result.nMatched ?? 0) : 0;
  if (!result || matched < 1) {
    return res.status(404).json({
      success: false,
      result: null,
      message: 'No settings found by to update',
    });
  } else {
    return res.status(200).json({
      success: true,
      result: [],
      message: 'we update all settings',
    });
  }
};

module.exports = updateManySetting;

export {};
