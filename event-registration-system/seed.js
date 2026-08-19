// Populates the database with sample users and events for quick testing.
// Run with: npm run seed
require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const User = require('./models/User');
const Event = require('./models/Event');
const Registration = require('./models/Registration');

const seed = async () => {
  await connectDB();

  await Promise.all([
    User.deleteMany({}),
    Event.deleteMany({}),
    Registration.deleteMany({}),
  ]);

  const organizer = await User.create({
    name: 'Olivia Organizer',
    email: 'organizer@example.com',
    password: 'password123',
    role: 'organizer',
  });

  const attendee = await User.create({
    name: 'Alex Attendee',
    email: 'attendee@example.com',
    password: 'password123',
    role: 'attendee',
  });

  const events = await Event.create([
    {
      title: 'Intro to Node.js Workshop',
      description: 'A hands-on workshop covering Node.js fundamentals and Express.',
      location: 'Community Tech Hub, Room 204',
      date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      capacity: 30,
      category: 'Workshop',
      organizer: organizer._id,
    },
    {
      title: 'Annual Developer Meetup',
      description: 'Networking and lightning talks from local developers.',
      location: 'Downtown Conference Center',
      date: new Date(Date.now() + 21 * 24 * 60 * 60 * 1000),
      capacity: 100,
      category: 'Meetup',
      organizer: organizer._id,
    },
  ]);

  await Registration.create({
    user: attendee._id,
    event: events[0]._id,
  });

  console.log('Seed data created:');
  console.log(`  Organizer login: organizer@example.com / password123`);
  console.log(`  Attendee login:  attendee@example.com / password123`);
  console.log(`  Events created: ${events.length}`);

  await mongoose.connection.close();
  process.exit(0);
};

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
