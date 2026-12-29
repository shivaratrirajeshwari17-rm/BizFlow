const express = require('express');
const router = express.Router();

import type { Request, Response } from 'express';

const path = require('path');
const { isPathInside } = require('../../utils/is-path-inside');

router.route('/:subPath/:directory/:file').get(function (req: Request, res: Response) {
  try {
    const subPath = String(req.params.subPath || '');
    const directory = String(req.params.directory || '');
    const file = String(req.params.file || '');

    // Never expose temporary rendered HTML files.
    if (/\.html?$/i.test(file)) {
      return res.status(404).json({
        success: false,
        result: null,
        message: 'File not found',
      });
    }

    const rootDir = path.join(__dirname, '../../public');
    const relativePath = path.join(subPath, directory, file);
    const absolutePath = path.join(rootDir, relativePath);

    if (!isPathInside(absolutePath, rootDir)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid filepath',
      });
    }

    return res.sendFile(absolutePath, (error: unknown) => {
      if (error && !res.headersSent) {
        return res.status(404).json({
          success: false,
          result: null,
          message: 'File not found',
        });
      }
    });
  } catch {
    return res.status(400).json({
      success: false,
      result: null,
      message: 'Invalid file request',
    });
  }
});

module.exports = router;

export {};
