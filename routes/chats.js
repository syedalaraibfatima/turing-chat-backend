const express = require('express');
const Chat = require('../models/Chat');
const Message = require('../models/Message');
const llmService = require('../services/llmService');

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const chats = await Chat.find({ userId: req.userId }).sort({ updatedAt: -1 });
    res.json(chats);
  } catch (err) {
    console.error('[GET /chats] error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

router.post('/', async (req, res) => {
  try {
    const chat = await Chat.create({ userId: req.userId });
    res.status(201).json(chat);
  } catch (err) {
    console.error('[POST /chats] error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const chat = await Chat.findById(req.params.id);
    if (!chat || chat.userId.toString() !== req.userId) {
      return res.status(404).json({ error: 'Chat not found' });
    }
    await Message.deleteMany({ chatId: chat._id });
    await chat.deleteOne();
    res.status(204).end();
  } catch (err) {
    console.error('[DELETE /chats/:id] error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

router.get('/:id/messages', async (req, res) => {
  try {
    const chat = await Chat.findById(req.params.id);
    if (!chat || chat.userId.toString() !== req.userId) {
      return res.status(404).json({ error: 'Chat not found' });
    }
    const messages = await Message.find({ chatId: chat._id }).sort({ createdAt: 1 });
    res.json(messages);
  } catch (err) {
    console.error('[GET /chats/:id/messages] error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

router.post('/:id/messages', async (req, res) => {
  try {
    const { content } = req.body;

    if (!content || !content.trim()) {
      return res.status(400).json({ error: 'Message content required' });
    }

    const chat = await Chat.findById(req.params.id);
    if (!chat || chat.userId.toString() !== req.userId) {
      return res.status(404).json({ error: 'Chat not found' });
    }

    const userMessage = await Message.create({
      chatId: chat._id,
      role: 'user',
      content: content.trim(),
    });

    if (chat.title === 'New Chat') {
      chat.title = content.trim().slice(0, 30);
      await chat.save();
    }

    const { message: assistantText } = await llmService.getReply(content);

    const assistantMessage = await Message.create({
      chatId: chat._id,
      role: 'assistant',
      content: assistantText,
    });

    chat.updatedAt = new Date();
    await chat.save();

    res.json({ userMessage, assistantMessage });
  } catch (err) {
    console.error('[POST /chats/:id/messages] error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
