import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const DEMO_STUDENTS = [
  {
    name: 'Nadia Putri Siregar',
    email: 'nadia.putri@students.usu.ac.id',
    nim: '231402001',
    faculty: 'Fasilkom-TI',
    studyProgram: 'Teknologi Informasi',
    entryYear: 2023,
    bio: 'Mahasiswa TI USU yang suka ngulik jaringan dan web app.',
  },
  {
    name: 'Rizky Pratama Lubis',
    email: 'rizky.pratama@students.usu.ac.id',
    nim: '220401045',
    faculty: 'Teknik',
    studyProgram: 'Teknik Sipil',
    entryYear: 2022,
    bio: 'Cari teman diskusi lintas fakultas dan rekan ngopi di kampus.',
  },
  {
    name: 'Siti Aisyah Nasution',
    email: 'siti.aisyah@students.usu.ac.id',
    nim: '240502018',
    faculty: 'Ekonomi dan Bisnis',
    studyProgram: 'Manajemen',
    entryYear: 2024,
    bio: 'Tertarik dengan komunitas bisnis kampus dan organisasi mahasiswa.',
  },
  {
    name: 'Budi Santoso Ginting',
    email: 'budi.santoso@students.usu.ac.id',
    nim: '230100072',
    faculty: 'Kedokteran',
    studyProgram: 'Pendidikan Dokter',
    entryYear: 2023,
    bio: 'Mahasiswa FK USU, butuh teman ngobrol santai saat istirahat.',
  },
  {
    name: 'Kevin Tarigan',
    email: 'kevin.tarigan@students.usu.ac.id',
    nim: '250903011',
    faculty: 'FISIP',
    studyProgram: 'Ilmu Komunikasi',
    entryYear: 2025,
    bio: 'Mahasiswa baru FISIP USU, senang kenalan dengan teman baru.',
  },
];

async function main() {
  const passwordHash = await bcrypt.hash('password123', 10);

  for (const student of DEMO_STUDENTS) {
    await prisma.user.upsert({
      where: { email: student.email },
      update: {
        name: student.name,
        faculty: student.faculty,
        studyProgram: student.studyProgram,
        entryYear: student.entryYear,
        bio: student.bio,
      },
      create: {
        ...student,
        password: passwordHash,
        role: 'student',
        accountStatus: 'active',
        verificationStatus: 'approved',
        preference: {
          create: {
            showNameInMatch: true,
            showNimInMatch: false,
            allowFriendRequests: true,
            messageNotifications: true,
          },
        },
      },
    });
  }

  console.log(`[Seed] ${DEMO_STUDENTS.length} akun mahasiswa demo siap (password: password123).`);
}

main()
  .catch((err) => {
    console.error('[Seed] Gagal:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
