require('dotenv').config();
const app = require('./src/app');
const { sequelize } = require('./src/config/database');

const PORT = process.env.PORT || 5000;
const isProd = process.env.NODE_ENV === 'production';

function validateEnv() {
  if (!process.env.JWT_SECRET) {
    if (isProd) {
      throw new Error('JWT_SECRET muhit o\'zgaruvchisi production rejimida majburiy!');
    }
    console.warn('⚠️ JWT_SECRET aniqlanmadi — faqat development uchun vaqtinchalik kalit ishlatilmoqda.');
    process.env.JWT_SECRET = 'dev_only_local_jwt_secret_do_not_use_in_prod';
  } else if (isProd && (process.env.JWT_SECRET.length < 32 || /change_me/i.test(process.env.JWT_SECRET))) {
    console.warn('⚠️ XAVFSIZLIK OGOHLANTIRISHI: Production uchun kamida 32 belgili mustahkam JWT_SECRET o\'rnating!');
  }
}

async function startServer() {
  try {
    validateEnv();
    await sequelize.authenticate();
    console.log('✅ MySQL ulanish muvaffaqiyatli');

    await sequelize.sync();
    console.log('✅ Barcha jadvallar sinxronlashtirildi');

    const { ensureColumns } = require('./src/services/schema.service');
    const added = await ensureColumns({ log: console.log });
    if (added) console.log(`🧱 ${added} ta yangi ustun qo'shildi`);

    const { ensureDefaultSeedData } = require('./src/services/initDb.service');
    await ensureDefaultSeedData();

    const { WebSocketServer } = require('ws');
    const { setupLiveAudioWebSocket } = require('./src/services/liveAudio.service');

    const server = app.listen(PORT, () => {
      console.log(`🚀 Server ishga tushdi: http://localhost:${PORT}`);
      console.log(`📋 Muhit: ${process.env.NODE_ENV || 'development'}`);
    });

    const wss = new WebSocketServer({ server });
    setupLiveAudioWebSocket(wss);
    console.log('🔌 WebSocket server tayyor');

    const shutdown = async (signal) => {
      console.log(`🛑 ${signal} qabul qilindi. Server xavfsiz to'xtatilmoqda...`);
      wss.close();
      server.close(async () => {
        try {
          await sequelize.close();
        } catch (_) {}
        process.exit(0);
      });
      setTimeout(() => process.exit(1), 10_000).unref();
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  } catch (error) {
    console.error('❌ Server ishga tushmadi:', error.message || error);
    if (error.original) console.error('  Asl xato:', error.original.message || error.original);
    process.exit(1);
  }
}

startServer();
