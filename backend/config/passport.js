const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const User = require('../models/User');

if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  passport.use(new GoogleStrategy({
    clientID: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackURL: "/api/auth/google/callback"
  },
    async (accessToken, refreshToken, profile, done) => {
      try {
        console.log('Passport Google Strategy Callback - Profile ID:', profile.id);
        // Check if user already exists
        let user = await User.findOne({ googleId: profile.id });

        if (user) {
          return done(null, user);
        } else {
          // Check if user exists with same email
          user = await User.findOne({ email: profile.emails[0].value });

          if (user) {
            // Link Google account to existing user
            user.googleId = profile.id;
            // Update profile photo if not present
            if (!user.profile) user.profile = {};
            if (!user.profile.profilePhoto) user.profile.profilePhoto = profile.photos[0].value;

            await user.save();
            return done(null, user);
          } else {
            // Create new user
            const newUser = new User({
              googleId: profile.id,
              email: profile.emails[0].value,
              username: `user_${profile.id.slice(-6)}`, // Auto-generate username
              role: 'employee',
              isEmailVerified: true,
              profile: {
                firstName: profile.name.givenName,
                lastName: profile.name.familyName,
                profilePhoto: profile.photos[0].value,
                email: profile.emails[0].value
              }
            });

            await newUser.save();
            return done(null, newUser);
          }
        }
      } catch (error) {
        console.error('Passport Google Strategy Error:', error);
        return done(error, null);
      }
    }
  ));
} else {
  console.warn('WARNING: GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET is missing. Google Login will be disabled.');
}

passport.serializeUser((user, done) => {
  done(null, user.id);
});

passport.deserializeUser(async (id, done) => {
  try {
    const user = await User.findById(id);
    done(null, user);
  } catch (error) {
    done(error, null);
  }
});

module.exports = passport;
