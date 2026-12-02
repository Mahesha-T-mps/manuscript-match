const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function addCompareXpertAccess() {
  try {
    console.log('Adding CompareXpert access to admin users...');

    // Update all admin users to have CompareXpert access
    const result = await prisma.user.updateMany({
      where: {
        role: 'ADMIN'
      },
      data: {
        comparexpertAccess: true
      }
    });

    console.log(`✓ Updated ${result.count} admin user(s) with CompareXpert access`);

    // Show summary
    const stats = await prisma.user.groupBy({
      by: ['role', 'comparexpertAccess'],
      _count: true
    });

    console.log('\nCompareXpert Access Summary:');
    stats.forEach(stat => {
      console.log(`  ${stat.role}: ${stat.comparexpertAccess ? 'Enabled' : 'Disabled'} - ${stat._count} users`);
    });

  } catch (error) {
    console.error('Error updating CompareXpert access:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

addCompareXpertAccess();
