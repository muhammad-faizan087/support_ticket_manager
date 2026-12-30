const mongoose = require("mongoose");
const {
  Ticket,
  ALLOWED_CATEGORIES,
  ALLOWED_PRIORITIES,
  ALLOWED_STATUSES,
} = require("../models/Ticket");

const formatMongooseErrors = (error) => {
  const errors = {};
  if (error.errors) {
    Object.keys(error.errors).forEach((field) => {
      errors[field] = error.errors[field].message;
    });
  }
  return errors;
};

const validateTicketInput = (body = {}, { isUpdate = false } = {}) => {
  const errors = {};
  const data = {};

  const has = (field) => Object.prototype.hasOwnProperty.call(body, field);

  if (!isUpdate || has("title")) {
    const title = typeof body.title === "string" ? body.title.trim() : "";
    if (!title) {
      errors.title = "Ticket title is required.";
    } else if (title.length < 2) {
      errors.title = "Title must be at least 2 characters long.";
    } else if (title.length > 120) {
      errors.title = "Title must not exceed 120 characters.";
    } else {
      data.title = title;
    }
  }

  if (!isUpdate || has("description")) {
    const description =
      typeof body.description === "string" ? body.description.trim() : "";
    if (!description) {
      errors.description = "Ticket description is required.";
    } else if (description.length < 4) {
      errors.description = "Description must be at least 4 characters long.";
    } else if (description.length > 2000) {
      errors.description = "Description must not exceed 2000 characters.";
    } else {
      data.description = description;
    }
  }

  if (!isUpdate || has("category")) {
    const category = typeof body.category === "string" ? body.category : "";
    if (!category) {
      errors.category = "Please select a category.";
    } else if (!ALLOWED_CATEGORIES.includes(category)) {
      errors.category = "Please select a valid category.";
    } else {
      data.category = category;
    }
  }

  if (!isUpdate || has("priority")) {
    const priority = typeof body.priority === "string" ? body.priority : "";
    if (!priority) {
      errors.priority = "Please select a priority.";
    } else if (!ALLOWED_PRIORITIES.includes(priority)) {
      errors.priority = "Please select a valid priority.";
    } else {
      data.priority = priority;
    }
  }

  if (isUpdate && has("status")) {
    const status = typeof body.status === "string" ? body.status : "";
    if (!ALLOWED_STATUSES.includes(status)) {
      errors.status = "Please select a valid status.";
    } else {
      data.status = status;
    }
  }

  if (isUpdate && Object.keys(errors).length === 0 && Object.keys(data).length === 0) {
    errors.general = "Please provide at least one valid field to update.";
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    data,
  };
};

const getTickets = async (req, res, next) => {
  try {
    const query = { userId: req.user._id };

    if (req.query.priority && req.query.priority !== "All") {
      if (!ALLOWED_PRIORITIES.includes(req.query.priority)) {
        return res.status(400).json({
          success: false,
          message: "Invalid priority filter.",
        });
      }
      query.priority = req.query.priority;
    }

    const tickets = await Ticket.find(query).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: tickets.length,
      tickets: tickets.map((ticket) => ticket.toSafeObject()),
    });
  } catch (error) {
    return next(error);
  }
};

const getTicketById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid ticket ID format.",
      });
    }

    const ticket = await Ticket.findOne({ _id: id, userId: req.user._id });

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: "Ticket not found.",
      });
    }

    return res.status(200).json({
      success: true,
      ticket: ticket.toSafeObject(),
    });
  } catch (error) {
    return next(error);
  }
};

const createTicket = async (req, res, next) => {
  try {
    const { isValid, errors, data } = validateTicketInput(req.body, {
      isUpdate: false,
    });

    if (!isValid) {
      return res.status(400).json({
        success: false,
        message: "Validation failed. Please check ticket fields.",
        errors,
      });
    }

    const ticket = await Ticket.create({
      ...data,
      userId: req.user._id,
      status: "Open",
    });

    return res.status(201).json({
      success: true,
      message: "Ticket created successfully.",
      ticket: ticket.toSafeObject(),
    });
  } catch (error) {
    if (error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: "Validation failed. Please check ticket fields.",
        errors: formatMongooseErrors(error),
      });
    }

    return next(error);
  }
};

const updateTicket = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid ticket ID format.",
      });
    }

    const { isValid, errors, data } = validateTicketInput(req.body, {
      isUpdate: true,
    });

    if (!isValid) {
      return res.status(400).json({
        success: false,
        message: errors.general || "Validation failed. Please check ticket fields.",
        errors,
      });
    }

    const ticket = await Ticket.findOneAndUpdate(
      { _id: id, userId: req.user._id },
      { $set: data },
      { returnDocument: "after", runValidators: true },
    );

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: "Ticket not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Ticket updated successfully.",
      ticket: ticket.toSafeObject(),
    });
  } catch (error) {
    if (error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: "Validation failed. Please check ticket fields.",
        errors: formatMongooseErrors(error),
      });
    }

    return next(error);
  }
};

const deleteTicket = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid ticket ID format.",
      });
    }

    const ticket = await Ticket.findOneAndDelete({
      _id: id,
      userId: req.user._id,
    });

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: "Ticket not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Ticket deleted successfully.",
      deletedId: ticket._id.toString(),
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getTickets,
  getTicketById,
  createTicket,
  updateTicket,
  deleteTicket,
};
