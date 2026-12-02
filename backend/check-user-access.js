const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function checkUserAccess() {
  try {
    console.log('Checking user access to CompareXpert...\n');

    // Get all users with their access levels
    const users = await prisma.user.findMany({
      select: {
        email: true,
        role: true,
        msxpertAccess: true,
        comparexpertAccess: true
      },
      orderBy: {
        email: 'asc'
      }
    });

    console.log('Total Users:', users.length);
    console.log('');

    // Show users with CompareXpert access
    console.log('=== Users WITH CompareXpert Access ===');
    const withAccess = users.filter(u => u.comparexpertAccess === true);
    if (withAccess.length === 0) {
      console.log('  None');
    } else {
      withAccess.forEach(u => {
        console.log(`  ✓ ${u.email} (${u.role})`);
      });
    }
    console.log('');

    // Show admins (should have auto-access)
    console.log('=== Admin Users ===');
    const admins = users.filter(u => u.role === 'ADMIN');
    admins.forEach(u => {
      console.log(`  ${u.email} - comparexpertAccess: ${u.comparexpertAccess}`);
    });
    console.log('');

    // Show all users (first 20)
    console.log('=== All Users (first 20) ===');
    users.slice(0, 20).forEach(u => {
      const msxpert = u.msxpertAccess ? '✓ MSXpert' : '✗ MSXpert';
      const comparexpert = u.comparexpertAccess ? '✓ CompareXpert' : '✗ CompareXpert';
      console.log(`  ${u.email.padEnd(40)} ${msxpert}  ${comparexpert}`);
    });

  } catch (error) {
    console.error('Error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

checkUserAccess();
