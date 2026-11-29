import { User } from '../models/User.js';
import { generateToken } from '../utils/generateToken.js';
import { apiSuccess, apiError } from '../utils/formatters.js';

export const registerUser = async (req, res, next) => {
  try {
    const { username, email, password } = req.body;

    const existingUser = await User.findOne({
      $or: [{ email: email.toLowerCase() }, { username }],
    }).select('+password');

    if (existingUser) {
      const isMatch = await existingUser.matchPassword(password);
      if (isMatch) {
        const token = generateToken(existingUser._id);
        return apiSuccess(
          res,
          {
            token,
            user: {
              id: existingUser._id,
              username: existingUser.username,
              email: existingUser.email,
              role: existingUser.role,
              avatar: existingUser.avatar,
              bio: existingUser.bio,
              createdAt: existingUser.createdAt,
            },
          },
          'User authenticated successfully',
          200
        );
      }
      if (existingUser.email === email.toLowerCase()) {
        return apiError(res, 'An account with this email already exists', 400, 'EMAIL_EXISTS');
      }
      return apiError(res, 'This username is already taken', 400, 'USERNAME_TAKEN');
    }

    const user = await User.create({
      username,
      email: email.toLowerCase(),
      password,
      role: 'user',
    });

    const token = generateToken(user._id);

    return apiSuccess(
      res,
      {
        token,
        user: {
          id: user._id,
          username: user.username,
          email: user.email,
          role: user.role,
          avatar: user.avatar,
          bio: user.bio,
          createdAt: user.createdAt,
        },
      },
      'User registered successfully',
      201
    );
  } catch (error) {
    next(error);
  }
};

export const loginUser = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
    if (!user) {
      return apiError(res, 'Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }

    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return apiError(res, 'Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }

    const token = generateToken(user._id);

    return apiSuccess(
      res,
      {
        token,
        user: {
          id: user._id,
          username: user.username,
          email: user.email,
          role: user.role,
          avatar: user.avatar,
          bio: user.bio,
          createdAt: user.createdAt,
        },
      },
      'Authentication successful'
    );
  } catch (error) {
    next(error);
  }
};

export const getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    return apiSuccess(res, { user }, 'User profile retrieved');
  } catch (error) {
    next(error);
  }
};

export const updateProfile = async (req, res, next) => {
  try {
    const { username, bio, avatar, role } = req.body;

    if (role !== undefined) {
      return apiError(res, "Modifying user role through profile update is prohibited.", 403, "ROLE_MODIFICATION_PROHIBITED");
    }
    const user = await User.findById(req.user._id);

    if (username && username !== user.username) {
      const taken = await User.findOne({ username });
      if (taken) {
        return apiError(res, 'Username already taken', 400, 'USERNAME_TAKEN');
      }
      user.username = username;
    }

    if (bio !== undefined) user.bio = bio;
    if (avatar !== undefined) user.avatar = avatar;

    const updatedUser = await user.save();

    return apiSuccess(
      res,
      {
        user: {
          id: updatedUser._id,
          username: updatedUser.username,
          email: updatedUser.email,
          role: updatedUser.role,
          avatar: updatedUser.avatar,
          bio: updatedUser.bio,
        },
      },
      'Profile updated successfully'
    );
  } catch (error) {
    next(error);
  }
};
