const jwt = require('jsonwebtoken');
const { GoogleGenAI } = require('@google/genai');
const { Conversation } = require('../models');

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// Shared with the text/audio chat so every specialty gets the same role-play rules
const { buildPatientSystemInstruction } = require('./gemini.service');

function extractToken(req, dataToken) {
  if (dataToken) return String(dataToken).trim();
  const authHeader = req?.headers?.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) return authHeader.slice(7).trim();
  try {
    const url = new URL(req.url, 'http://localhost');
    return url.searchParams.get('token');
  } catch {
    return null;
  }
}

function setupLiveAudioWebSocket(wss) {
  wss.on('connection', (ws, req) => {
    let geminiLiveSession = null;
    let conversationId = null;
    let currentConversation = null;
    let authedUser = null;

    // Agar token URL query yoki Authorization header orqali kelgan bo'lsa darhol tekshiramiz
    const initialToken = extractToken(req);
    if (initialToken && process.env.JWT_SECRET) {
      try {
        authedUser = jwt.verify(initialToken, process.env.JWT_SECRET, { algorithms: ['HS256'] });
      } catch {
        ws.close(1008, 'Token yaroqsiz');
        return;
      }
    }

    ws.on('message', async (message) => {
      try {
        const data = JSON.parse(message.toString());

        if (data.type === 'init') {
          if (!authedUser) {
            const token = extractToken(req, data.token);
            if (!token || !process.env.JWT_SECRET) {
              ws.send(JSON.stringify({ type: 'error', message: 'Avtorizatsiya talab qilinadi' }));
              ws.close(1008, 'Unauthorized');
              return;
            }
            try {
              authedUser = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
            } catch {
              ws.send(JSON.stringify({ type: 'error', message: 'Token yaroqsiz' }));
              ws.close(1008, 'Unauthorized');
              return;
            }
          }

          conversationId = data.conversationId;
          const moduleId = Number(data.moduleId) || 1;

          if (conversationId) {
            currentConversation = await Conversation.findByPk(conversationId);
            if (currentConversation && currentConversation.student_id !== authedUser.id) {
              ws.send(JSON.stringify({ type: 'error', message: 'Sessiyaga ruxsat yo\'q' }));
              ws.close(1008, 'Forbidden');
              return;
            }
          }

          if (!currentConversation) {
            currentConversation = await Conversation.create({
              student_id: authedUser.id,
              module_id: moduleId,
              attempt_type: 'practice',
              status: 'active',
              dynamic_scenario: '{}',
            });
            conversationId = currentConversation.id;
          }

          let scenarioObj = {};
          try {
            scenarioObj = JSON.parse(currentConversation.dynamic_scenario);
          } catch (_) {}

          const systemInstruction = buildPatientSystemInstruction(scenarioObj);

          geminiLiveSession = await ai.live.connect({
            model: 'gemini-2.0-flash-exp',
            config: {
              systemInstruction: { parts: [{ text: systemInstruction }] },
              generationConfig: {
                responseModalities: ['AUDIO'],
                speechConfig: {
                  voiceConfig: {
                    prebuiltVoiceConfig: {
                      voiceName: 'Aoede',
                    },
                  },
                },
              },
            },
          });

          ws.send(JSON.stringify({ type: 'ready', conversationId }));

          // Start listening to Gemini stream
          (async () => {
            for await (const msg of geminiLiveSession) {
              if (msg.serverContent && msg.serverContent.modelTurn) {
                const content = msg.serverContent.modelTurn;
                for (const part of content.parts) {
                  if (part.inlineData && part.inlineData.data) {
                    ws.send(JSON.stringify({
                      type: 'audio',
                      data: part.inlineData.data,
                    }));
                  }
                  if (part.text) {
                    ws.send(JSON.stringify({
                      type: 'transcript',
                      text: part.text,
                    }));
                  }
                }
              }
            }
          })().catch((err) => {
            console.error('Gemini Live session error:', err.message);
            if (ws.readyState === ws.OPEN) {
              ws.send(JSON.stringify({ type: 'error', message: 'Ovozli aloqa uzildi.' }));
            }
          });
        }

        if (data.type === 'audio_chunk' && geminiLiveSession && authedUser) {
          geminiLiveSession.send({
            realtimeInput: {
              mediaChunks: [{
                mimeType: 'audio/pcm;rate=16000',
                data: data.data,
              }],
            },
          });
        }
      } catch (e) {
        console.error('WS Message Error:', e.message);
      }
    });

    ws.on('close', () => {
      geminiLiveSession = null;
    });
  });
}

module.exports = { setupLiveAudioWebSocket };
