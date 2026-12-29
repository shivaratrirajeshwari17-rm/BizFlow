const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const { generate: uniqueId } = require('shortid');

import type { Request, Response } from 'express';

const updateProfilePassword = async (userModel: string, req: Request, res: Response) => {
  const UserPassword = mongoose.model(userModel + 'Password');

  const reqUserName = userModel.toLowerCase();
  const userProfile = (req as unknown as Record<string, unknown>)[reqUserName] as {
    _id: string;
    email: string;
    name: string;
    surname: string;
    photo?: string;
    role?: string;
    enabled?: boolean;
  };
  let { password, passwordCheck } = req.body as { password?: string; passwordCheck?: string };

  if (typeof password !== 'string' || typeof passwordCheck !== 'string' || !password || !passwordCheck)
    return res.status(400).json({
      success: false,
      result: null,
      message: 'Not all fields have been entered.',
      msg: 'Not all fields have been entered.',
    });

  if (password.length < 8)
    return res.status(400).json({
      success: false,
      result: null,
      message: 'The password needs to be at least 8 characters long.',
      msg: 'The password needs to be at least 8 characters long.',
    });

  if (password !== passwordCheck)
    return res.status(400).json({
      success: false,
      result: null,
      message: 'Enter the same password twice for verification.',
      msg: 'Enter the same password twice for verification.',
    });

  const isDemo = process.env.DEMO === 'true';

  if (isDemo || userProfile.email === 'admin@admin.com') {
    return res.status(403).json({
      success: false,
      result: null,
      message: "you couldn't update demo password",
    });
  }

  // Find document by id and updates with the required fields

  const salt = uniqueId();

  const passwordHash = bcrypt.hashSync(salt + password);

  const UserPasswordData = {
    password: passwordHash,
    salt: salt,
  };

  const resultPassword = await UserPassword.findOneAndUpdate(
    { user: userProfile._id, removed: false },
    {
      $set: { ...UserPasswordData, loggedSessions: [] },
      $inc: { sessionVersion: 1 },
    },
    { new: true }
  ).exec();

  if (!resultPassword) {
    return res.status(403).json({
      success: false,
      result: null,
      message: "User Password couldn't save correctly",
    });
  }

  return res.status(200).json({
    success: true,
    result: {},
    message: 'we update the password by this id: ' + userProfile._id,
  });
};

module.exports = updateProfilePassword;

export {};
