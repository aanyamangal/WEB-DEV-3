const express = require("express");
const { ObjectId } = require("mongodb");
const { getDB } = require("../db");
const { authenticateToken } = require("../middleware/auth");
const appEvents = require("../events");

const router = express.Router();
router.use(authenticateToken);

function validId(id) {
  return ObjectId.isValid(id) && String(new ObjectId(id)) === id;
}

// GET /api/notes - list only the logged-in user's notes
router.get("/", async (req, res) => {
  try {
    const notes = await getDB().collection("notes")
      .find({ owner: req.user.id })
      .sort({ updatedAt: -1 })
      .toArray();

    res.json(notes.map(n => ({ ...n, _id: n._id.toString() })));
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
});

// GET /api/notes/:id - get one owned note
router.get("/:id", async (req, res) => {
  if (!validId(req.params.id)) return res.status(400).json({ message: "Invalid note id" });
  try {
    const note = await getDB().collection("notes").findOne({
      _id: new ObjectId(req.params.id),
      owner: req.user.id
    });
    if (!note) return res.status(404).json({ message: "Note not found" });
    res.json({ ...note, _id: note._id.toString() });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
});

// POST /api/notes - create note
router.post("/", async (req, res) => {
  const { title, content } = req.body || {};
  if (typeof title !== "string" || !title.trim() || title.length > 120) {
    return res.status(400).json({ message: "Title is required and must be at most 120 characters" });
  }
  if (typeof content !== "string" || !content.trim() || content.length > 10000) {
    return res.status(400).json({ message: "Content is required and must be at most 10000 characters" });
  }

  try {
    const now = new Date();
    const note = {
      title: title.trim(),
      content: content.trim(),
      owner: req.user.id,
      createdAt: now,
      updatedAt: now
    };
    const result = await getDB().collection("notes").insertOne(note);
    const created = { ...note, _id: result.insertedId.toString() };

    appEvents.emit("note:created", { noteId: created._id, owner: req.user.id });
    res.status(201).json(created);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
});

// PUT /api/notes/:id - update an owned note
router.put("/:id", async (req, res) => {
  if (!validId(req.params.id)) return res.status(400).json({ message: "Invalid note id" });
  const { title, content } = req.body || {};
  if (typeof title !== "string" || !title.trim() || title.length > 120 ||
      typeof content !== "string" || !content.trim() || content.length > 10000) {
    return res.status(400).json({ message: "Valid title and content are required" });
  }

  try {
    const result = await getDB().collection("notes").findOneAndUpdate(
      { _id: new ObjectId(req.params.id), owner: req.user.id },
      { $set: { title: title.trim(), content: content.trim(), updatedAt: new Date() } },
      { returnDocument: "after" }
    );
    if (!result) return res.status(404).json({ message: "Note not found" });
    res.json({ ...result, _id: result._id.toString() });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
});

// DELETE /api/notes/:id - delete an owned note
router.delete("/:id", async (req, res) => {
  if (!validId(req.params.id)) return res.status(400).json({ message: "Invalid note id" });
  try {
    const result = await getDB().collection("notes").deleteOne({
      _id: new ObjectId(req.params.id),
      owner: req.user.id
    });
    if (!result.deletedCount) return res.status(404).json({ message: "Note not found" });
    res.json({ message: "Note deleted" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
});

module.exports = router;
