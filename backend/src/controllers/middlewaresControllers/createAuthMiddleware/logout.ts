const mongoose = require('mongoose');

import type { Request, Response } from 'express';
import type { AuthenticatedRequest } from '@/types/common';

const logout = async (req: Request, res: Response, { userModel }: { userModel: string }) => {
  const UserPassword = mongoose.model(userModel + 'Password');
  const reqUserName = userModel.toLowerCase();
  const currentUser = (req as unknown as Record<string, { _id?: string } | undefined>)[reqUserName];

  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

  if (currentUser?._id) {
    if (token) {
      await UserPassword.findOneAndUpdate(
        { user: currentUser._id, removed: false },
        { $pull: { loggedSessions: token } },
        { new: true }
      ).exec();
    } else {
      await UserPassword.findOneAndUpdate(
        { user: currentUser._id, removed: false },
        { $set: { loggedSessions: [] } },
        { new: true }
      ).exec();
    }
  }

  return res.json({
    success: true,
    result: {},
    message: 'Successfully logout',
  });
};

module.exports = logout;

export {};
