const mongoose = require("mongoose");

const ALLOWED_CATEGORIES = [
  "Technical_Issue",
  "Billing",
  "Account",
  "General_Inquiry",
];

const ALLOWED_PRIORITIES = ["Low", "Medium", "High"];

const ALLOWED_STATUSES = ["Open", "In Progress", "Resolved"];

const ticketSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Ticket owner (userId) is required."],
      index: true,
    },
    title: {
      type: String,
      required: [true, "Ticket title is required."],
      trim: true,
      minlength: [2, "Title must be at least 2 characters long."],
      maxlength: [120, "Title must not exceed 120 characters."],
    },
    description: {
      type: String,
      required: [true, "Ticket description is required."],
      trim: true,
      minlength: [4, "Description must be at least 4 characters long."],
      maxlength: [2000, "Description must not exceed 2000 characters."],
    },
    category: {
      type: String,
      required: [true, "Ticket category is required."],
      enum: {
        values: ALLOWED_CATEGORIES,
        message: "Please select a valid category.",
      },
    },
    priority: {
      type: String,
      required: [true, "Ticket priority is required."],
      enum: {
        values: ALLOWED_PRIORITIES,
        message: "Please select a valid priority.",
      },
    },
    status: {
      type: String,
      default: "Open",
      enum: {
        values: ALLOWED_STATUSES,
        message: "Please select a valid status.",
      },
    },
  },
  {
    timestamps: true,
  },
);

ticketSchema.index({ userId: 1, createdAt: -1 });

ticketSchema.methods.toSafeObject = function () {
  const fullId = this._id.toString();

  return {
    id: fullId,
    shortId: fullId.slice(-8),
    userId: this.userId.toString(),
    title: this.title,
    description: this.description,
    category: this.category,
    priority: this.priority,
    status: this.status,
    date: this.createdAt,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

module.exports = {
  Ticket: mongoose.models.Ticket || mongoose.model("Ticket", ticketSchema),
  ALLOWED_CATEGORIES,
  ALLOWED_PRIORITIES,
  ALLOWED_STATUSES,
};
