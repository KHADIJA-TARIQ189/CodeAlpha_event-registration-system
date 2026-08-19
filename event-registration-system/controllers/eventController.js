const Event = require('../models/Event');
const Registration = require('../models/Registration');

// @desc    Get list of events (supports search, category filter, pagination, upcoming-only)
// @route   GET /api/events
// @access  Public
exports.getEvents = async (req, res, next) => {
  try {
    const { search, category, upcomingOnly, page = 1, limit = 10 } = req.query;

    const query = { isCancelled: false };

    if (search) {
      query.$text = { $search: search };
    }
    if (category) {
      query.category = category;
    }
    if (upcomingOnly === 'true') {
      query.date = { $gte: new Date() };
    }

    const pageNum = Math.max(parseInt(page, 10) || 1, 1);
    const limitNum = Math.min(Math.max(parseInt(limit, 10) || 10, 1), 100);
    const skip = (pageNum - 1) * limitNum;

    const [events, total] = await Promise.all([
      Event.find(query)
        .populate('organizer', 'name email')
        .populate('registrationCount')
        .sort({ date: 1 })
        .skip(skip)
        .limit(limitNum),
      Event.countDocuments(query),
    ]);

    res.status(200).json({
      success: true,
      count: events.length,
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum),
      data: events,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get single event details
// @route   GET /api/events/:id
// @access  Public
exports.getEvent = async (req, res, next) => {
  try {
    const event = await Event.findById(req.params.id)
      .populate('organizer', 'name email')
      .populate('registrationCount');

    if (!event) {
      return res.status(404).json({ success: false, message: 'Event not found' });
    }

    // Remaining capacity, useful for the frontend registration form
    const seatsTaken = event.registrationCount || 0;
    const seatsRemaining = Math.max(event.capacity - seatsTaken, 0);

    res.status(200).json({
      success: true,
      data: { ...event.toObject(), seatsRemaining },
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Create a new event
// @route   POST /api/events
// @access  Private (organizer, admin)
exports.createEvent = async (req, res, next) => {
  try {
    const { title, description, location, date, capacity, category } = req.body;

    if (!title || !description || !location || !date || !capacity) {
      return res.status(400).json({
        success: false,
        message: 'title, description, location, date and capacity are required',
      });
    }

    if (new Date(date) < new Date()) {
      return res.status(400).json({ success: false, message: 'Event date must be in the future' });
    }

    const event = await Event.create({
      title,
      description,
      location,
      date,
      capacity,
      category,
      organizer: req.user._id,
    });

    res.status(201).json({ success: true, data: event });
  } catch (err) {
    next(err);
  }
};

// @desc    Update an event
// @route   PUT /api/events/:id
// @access  Private (organizer who owns it, or admin)
exports.updateEvent = async (req, res, next) => {
  try {
    let event = await Event.findById(req.params.id);
    if (!event) {
      return res.status(404).json({ success: false, message: 'Event not found' });
    }

    if (event.organizer.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorized to update this event' });
    }

    const allowedFields = ['title', 'description', 'location', 'date', 'capacity', 'category', 'isCancelled'];
    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) event[field] = req.body[field];
    });

    await event.save();
    res.status(200).json({ success: true, data: event });
  } catch (err) {
    next(err);
  }
};

// @desc    Delete an event
// @route   DELETE /api/events/:id
// @access  Private (organizer who owns it, or admin)
exports.deleteEvent = async (req, res, next) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) {
      return res.status(404).json({ success: false, message: 'Event not found' });
    }

    if (event.organizer.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorized to delete this event' });
    }

    await Registration.deleteMany({ event: event._id });
    await event.deleteOne();

    res.status(200).json({ success: true, message: 'Event and its registrations were deleted' });
  } catch (err) {
    next(err);
  }
};

// @desc    Get all attendees registered for an event
// @route   GET /api/events/:id/attendees
// @access  Private (organizer who owns it, or admin)
exports.getEventAttendees = async (req, res, next) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) {
      return res.status(404).json({ success: false, message: 'Event not found' });
    }

    if (event.organizer.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorized to view attendees for this event' });
    }

    const registrations = await Registration.find({ event: event._id, status: 'confirmed' })
      .populate('user', 'name email')
      .sort({ createdAt: 1 });

    res.status(200).json({ success: true, count: registrations.length, data: registrations });
  } catch (err) {
    next(err);
  }
};
