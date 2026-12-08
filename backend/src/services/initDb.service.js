const bcrypt = require('bcryptjs');
const { User, Specialty, StudentGroup, TeacherGroup } = require('../models');
const { specialties: SPECIALTIES } = require('../../scripts/config');

const LEGACY_NAMES = {
  STOM:      ['stomatologiya', 'stomatology', 'dentistry'],
  GEN_MED:   ['davolash ishi', 'general medicine'],
  PED:       ['pediatriya ishi', 'pediatriya', 'pediatrics'],
  NURSING:   ['hamshiralik ishi', 'nursing', 'nursery'],
  FIRST_AID: ['tez tibbiy yordam', 'first aid', 'emergency medicine'],
};

/**
 * Makes sure all 5 yo'nalish rows exist (matched by code, or by legacy name for
 * databases created before the code column existed). Module content itself is
 * loaded with `node datas.js`.
 */
async function ensureSpecialties() {
  let hasCode = true;
  try { await Specialty.findOne({ where: { code: 'STOM' }, attributes: ['id'] }); } catch (_) { hasCode = false; }
  const rows = await Specialty.findAll(hasCode ? {} : { attributes: ['id', 'name', 'name_uz', 'name_ru', 'name_en'] });
  for (const spec of SPECIALTIES) {
    const names = LEGACY_NAMES[spec.code] || [];
    let row = hasCode ? rows.find(r => r.code === spec.code) : null;
    if (!row) row = rows.find(r => (!hasCode || !r.code) && [r.name, r.name_uz, r.name_en].filter(Boolean).some(n => names.includes(String(n).trim().toLowerCase())));
    const values = { name: spec.name, name_uz: spec.name_uz, name_ru: spec.name_ru, name_en: spec.name_en };
    if (hasCode) Object.assign(values, { code: spec.code, icon: spec.icon, student_role: spec.student_role });
    if (row) { if (hasCode && !row.code) await row.update(values); }
    else { row = await Specialty.create(values); rows.push(row); console.log(`🏥 [HOST READY] Yo'nalish yaratildi: ${spec.name} (${spec.code})`); }
  }
  return rows;
}

/**
 * Ensures system baseline accounts and essential data exist on every boot.
 * In production, reads SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD from env and
 * avoids printing plaintext credentials or auto-seeding weak demo accounts unless enabled.
 */
async function ensureDefaultSeedData() {
  try {
    const isProd = process.env.NODE_ENV === 'production';

    // 1. Ensure Super Admin
    const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@gmail.com';
    const adminPass = process.env.SEED_ADMIN_PASSWORD || (isProd ? null : 'admin123');

    let admin = await User.findOne({ where: { email: adminEmail } });
    if (!admin && adminPass) {
      const adminHash = await bcrypt.hash(adminPass, 10);
      admin = await User.create({
        full_name: 'Super Admin',
        email: adminEmail,
        password_hash: adminHash,
        role: 'admin',
      });
      console.log(`👑 [HOST READY] Admin yaratildi: ${adminEmail}`);
    } else if (admin && admin.role !== 'admin') {
      await admin.update({ role: 'admin' });
      console.log(`👑 [HOST READY] ${adminEmail} roli admin qilib yangilandi.`);
    }

    // 2. Ensure the 5 specialties (yo'nalishlar) exist — module content is loaded with `node datas.js`
    const specialties = await ensureSpecialties();
    const specialty = specialties.find(s => s.code === 'STOM' || /stomatolog/i.test(s.name || '')) || specialties[0];

    // Production muhitida demo foydalanuvchilar faqat SEED_DEMO_USERS=true bo'lsagina yaratiladi
    if (isProd && process.env.SEED_DEMO_USERS !== 'true') {
      return;
    }

    // 3. Ensure baseline Student Group
    let group = await StudentGroup.findOne();
    if (!group && specialty) {
      group = await StudentGroup.create({
        name: '101-Stomatologiya',
        specialty_id: specialty.id,
        academic_year: '2025-2026',
      });
      console.log('👥 [HOST READY] Boshlang\'ich guruh yaratildi: 101-Stomatologiya');
    }

    // 4. Ensure Teacher Account
    const teacherEmail = 'teacher@vpe.uz';
    let teacher = await User.findOne({ where: { email: teacherEmail } });
    if (!teacher) {
      const teacherHash = await bcrypt.hash(process.env.SEED_TEACHER_PASSWORD || 'teacher123', 10);
      teacher = await User.create({
        full_name: 'Dr. John Watson',
        email: teacherEmail,
        password_hash: teacherHash,
        role: 'teacher',
        specialty_id: specialty?.id || null,
      });
      console.log(`👨‍🏫 [HOST READY] O'qituvchi akkaunti yaratildi: ${teacherEmail}`);
    }

    if (teacher && group) {
      const link = await TeacherGroup.findOne({ where: { teacher_id: teacher.id, group_id: group.id } });
      if (!link) {
        await TeacherGroup.create({ teacher_id: teacher.id, group_id: group.id });
        console.log(`🔗 [HOST READY] O'qituvchi ${teacher.email} -> ${group.name} guruhiga biriktirildi.`);
      }
    }

    // 5. Ensure Student Account
    const studentEmail = 'student@vpe.uz';
    let student = await User.findOne({ where: { email: studentEmail } });
    if (!student) {
      const studentHash = await bcrypt.hash(process.env.SEED_STUDENT_PASSWORD || 'student123', 10);
      await User.create({
        full_name: 'Ali Valiyev',
        email: studentEmail,
        password_hash: studentHash,
        role: 'student',
        specialty_id: specialty?.id || null,
        group_id: group?.id || null,
        current_level: 1,
      });
      console.log(`👨‍🎓 [HOST READY] Talaba akkaunti yaratildi: ${studentEmail}`);
    }

    // 6. Ensure Student All Account
    const studentAllEmail = 'allstudent@vpe.uz';
    let studentAll = await User.findOne({ where: { email: studentAllEmail } });
    if (!studentAll) {
      const allHash = await bcrypt.hash(process.env.SEED_STUDENT_PASSWORD || 'student123', 10);
      await User.create({
        full_name: 'Erkin yo\'nalish talabasi',
        email: studentAllEmail,
        password_hash: allHash,
        role: 'student_all',
        specialty_id: specialty?.id || 1,
        group_id: group?.id || null,
        current_level: 1,
      });
      console.log(`🌟 [HOST READY] Erkin yo'nalish talabasi yaratildi: ${studentAllEmail}`);
    }

  } catch (err) {
    console.error('⚠️ [HOST INIT] ensureDefaultSeedData xatolik:', err.message);
  }
}

module.exports = { ensureDefaultSeedData };
