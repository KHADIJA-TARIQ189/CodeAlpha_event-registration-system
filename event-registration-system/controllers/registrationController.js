const mongoose = require('mongoose');
const Event = require('../models/Event');
const Registration = require('../models/Registration');

// @desc    Register the logged-in user for an event
// @route   POST /api/events/:id/register
// @access  Private
exports.registerForEvent = async (req, res, next) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) {
      return res.status(404).json({ success: false, message: 'Event not found' });
    }
    if (event.isCancelled) {
      return res.status(400).json({ success: false, message: 'This event has been cancelled' });
    }
    if (new Date(event.date) < new Date()) {
      return res.status(400).json({ success: false, message: 'Cannot register for a past event' });
    }

    // Check for an existing registration (confirmed or previously cancelled)
    const existing = await Registration.findOne({ user: req.user._id, event: event._id });
    if (existing) {
      if (existing.status === 'confirmed') {
        return res.status(400).json({ success: false, message: 'You are already registered for this event' });
      }
      // Re-activate a cancelled registration instead of creating a duplicate
      const confirmedCount = await Registration.countDocuments({ event: event._id, status: 'confirmed' });
      if (confirmedCount >= event.capacity) {
        return res.status(400).json({ success: false, message: 'This event is fully booked' });
      }
      existing.status = 'confirmed';
      existing.cancelledAt = undefined;
      existing.notes = req.body.notes || existing.notes;
      await existing.save();
      return res.status(200).json({ success: true, data: existing });
    }

    // Enforce capacity
    const confirmedCount = await Registration.countDocuments({ event: event._id, status: 'confirmed' });
    if (confirmedCount >= event.capacity) {
      return res.status(400).json({ success: false, message: 'This event is fully booked' });
    }

    const registration = await Registration.create({
      user: req.user._id,
      event: event._id,
      notes: req.body.notes,
    });

    res.status(201).json({ success: true, data: registration });
  } catch (err) {
    // Handle race-condition duplicate key errors gracefully
    if (err.code === 11000) {
      return res.status(400).json({ success: false, message: 'You are already registered for this event' });
    }
    next(err);
  }
};

// @desc    Get all registrations for the logged-in user
// @route   GET /api/registrations/me
// @access  Private
exports.getMyRegistrations = async (req, res, next) => {
  try {
    const { status } = req.query;
    const query = { user: req.user._id };
    if (status) query.status = status;

    const registrations = await Registration.find(query)
      .populate({
        path: 'event',
        select: 'title description location date capacity category isCancelled',
      })
      .sort({ createdAt: -1 });

    res.status(200).json({ success: true, count: registrations.length, data: registrations });
  } catch (err) {
    next(err);
  }
};

// @desc    Get single registration by id (owner or admin only)
// @route   GET /api/registrations/:id
// @access  Private
exports.getRegistration = async (req, res, next) => {
  try {
    const registration = await Registration.findById(req.params.id).populate('event');
    if (!registration) {
      return res.status(404).json({ success: false, message: 'Registration not found' });
    }
    if (registration.user.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorized to view this registration' });
    }
    res.status(200).json({ success: true, data: registration });
  } catch (err) {
    next(err);
  }
};

// @desc    Cancel a registration
// @route   DELETE /api/registrations/:id
// @access  Private (owner or admin)
exports.cancelRegistration = async (req, res, next) => {
  try {
    const registration = await Registration.findById(req.params.id);
    if (!registration) {
      return res.status(404).json({ success: false, message: 'Registration not found' });
    }

    if (registration.user.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorized to cancel this registration' });
    }

    if (registration.status === 'cancelled') {
      return res.status(400).json({ success: false, message: 'Registration is already cancelled' });
    }

    registration.status = 'cancelled';
    registration.cancelledAt = new Date();
    await registration.save();

    res.status(200).json({ success: true, message: 'Registration cancelled', data: registration });
  } catch (err) {
    next(err);
  }
};
