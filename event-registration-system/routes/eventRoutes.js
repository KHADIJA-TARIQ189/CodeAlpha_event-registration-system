const express = require('express');
const router = express.Router();
const {
  getEvents,
  getEvent,
  createEvent,
  updateEvent,
  deleteEvent,
  getEventAttendees,
} = require('../controllers/eventController');
const { registerForEvent } = require('../controllers/registrationController');
const { protect, authorize } = require('../middleware/auth');

// Public
router.get('/', getEvents);
router.get('/:id', getEvent);

// Private - organizer/admin manage events
router.post('/', protect, authorize('organizer', 'admin'), createEvent);
router.put('/:id', protect, authorize('organizer', 'admin'), updateEvent);
router.delete('/:id', protect, authorize('organizer', 'admin'), deleteEvent);
router.get('/:id/attendees', protect, authorize('organizer', 'admin'), getEventAttendees);

// Private - any authenticated user can register for an event
router.post('/:id/register', protect, registerForEvent);

module.exports = router;
