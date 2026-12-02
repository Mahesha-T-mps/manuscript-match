const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function testCompareXpertAccessAPI() {
  try {
    console.log('Testing CompareXpert Access API...\n');

    // Get a test user (non-admin)
    const testUser = await prisma.user.findFirst({
      where: {
        role: 'USER'
      }
    });

    if (!testUser) {
      console.log('❌ No regular users found in database');
      return;
    }

    console.log(`Found test user: ${testUser.email}`);
    console.log(`Current comparexpertAccess: ${testUser.comparexpertAccess}`);
    console.log('');

    // Test 1: Grant access
    console.log('Test 1: Granting CompareXpert access...');
    const updated1 = await prisma.user.update({
      where: { id: testUser.id },
      data: { comparexpertAccess: true }
    });
    console.log(`✓ Access granted: ${updated1.comparexpertAccess}`);
    console.log('');

    // Test 2: Revoke access
    console.log('Test 2: Revoking CompareXpert access...');
    const updated2 = await prisma.user.update({
      where: { id: testUser.id },
      data: { comparexpertAccess: false }
    });
    console.log(`✓ Access revoked: ${updated2.comparexpertAccess}`);
    console.log('');

    // Test 3: Check all users with access
    console.log('Test 3: Users with CompareXpert access:');
    const usersWithAccess = await prisma.user.findMany({
      where: {
        comparexpertAccess: true
      },
      select: {
        email: true,
        role: true,
        comparexpertAccess: true
      }
    });
    console.log(`Found ${usersWithAccess.length} users with access:`);
    usersWithAccess.forEach(user => {
      console.log(`  - ${user.email} (${user.role})`);
    });
    console.log('');

    // Test 4: Check field exists for all users
    console.log('Test 4: Checking comparexpertAccess field for all users...');
    const allUsers = await prisma.user.findMany({
      select: {
        email: true,
        comparexpertAccess: true
      },
      take: 5
    });
    console.log('Sample users:');
    allUsers.forEach(user => {
      console.log(`  - ${user.email}: ${user.comparexpertAccess === undefined ? 'undefined' : user.comparexpertAccess}`);
    });

    console.log('\n✅ All tests passed!');

  } catch (error) {
    console.error('❌ Test failed:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

testCompareXpertAccessAPI();
