const express = require("express");
const {
  getTickets,
  getTicketById,
  createTicket,
  updateTicket,
  deleteTicket,
} = require("../controllers/ticketController");
const { isAuthenticated } = require("../middleware/auth");

const router = express.Router();

router.use(isAuthenticated);

router.get("/", getTickets);
router.get("/:id", getTicketById);
router.post("/", createTicket);
router.patch("/:id", updateTicket);
router.delete("/:id", deleteTicket);

module.exports = router;
