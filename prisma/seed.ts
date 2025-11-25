import prisma from '../config/database';
import bcrypt from 'bcryptjs';

async function seed() {
  try {
    console.log('🌱 Starting database seeding...');

    // 1. Create admin user if doesn't exist
    let adminUser = await prisma.user.findFirst({
      where: { role: 'admin' }
    });

    if (!adminUser) {
      const hashedPassword = await bcrypt.hash('Admin@123', 10);
      adminUser = await prisma.user.create({
        data: {
          fullName: 'HubPilot Admin',
          email: 'admin@hubpilot.com',
          password: hashedPassword,
          role: 'admin',
          termsAccepted: true,
          bioCompleted: true
        }
      });
      console.log('✅ Admin user created');
    } else {
      console.log('ℹ️  Admin user already exists');
    }

    // 2. Create default community if doesn't exist
    let defaultCommunity = await prisma.community.findFirst({
      where: { isDefaultCommunity: true }
    });
    

    if (!defaultCommunity) {
      defaultCommunity = await prisma.community.create({
        data: {
          name: 'Hubpilot Community',
          description: 'The default community for all HubPilot members. Connect, learn, and grow together!',
          isDefaultCommunity: true,
          isPublic: true,
          creatorId: adminUser.id,
          memberCount: 1
        }
      });
      console.log('✅ Default community created');

      // Add admin as member
      await prisma.communityMember.create({
        data: {
          communityId: defaultCommunity.id,
          userId: adminUser.id,
          role: 'admin'
        }
      });
      console.log('✅ Admin added to default community');
    } else {
      console.log('ℹ️  Default community already exists');
    }

    // 3. Create categories for default community
    const categories = [
      { name: 'All', slug: 'all', icon: '🌐', order: 0 },
      { name: 'Finance', slug: 'finance', icon: '💰', order: 1 },
      { name: 'AI', slug: 'ai', icon: '🤖', order: 2 },
      { name: 'Stocks', slug: 'stocks', icon: '📈', order: 3 },
      { name: 'Startup', slug: 'startup', icon: '🚀', order: 4 },
      { name: 'Crypto', slug: 'crypto', icon: '₿', order: 5 },
      { name: 'Politics', slug: 'politics', icon: '🏛️', order: 6 },
      { name: 'Investing', slug: 'investing', icon: '💹', order: 7 },
      { name: 'Trading', slug: 'trading', icon: '📊', order: 8 },
      { name: 'Health', slug: 'health', icon: '🏥', order: 9 },
      { name: 'Others', slug: 'others', icon: '📦', order: 10 }
    ];

    for (const category of categories) {
      const existingCategory = await prisma.communityCategory.findUnique({
        where: {
          communityId_slug: {
            communityId: defaultCommunity.id,
            slug: category.slug
          }
        }
      });

      if (!existingCategory) {
        await prisma.communityCategory.create({
          data: {
            communityId: defaultCommunity.id,
            name: category.name,
            slug: category.slug,
            icon: category.icon,
            order: category.order
          }
        });
        console.log(`✅ Category created: ${category.name}`);
      } else {
        console.log(`ℹ️  Category already exists: ${category.name}`);
      }
    }

    // 4. Auto-join all pilots to default community
    const pilots = await prisma.user.findMany({
      where: { role: 'pilot' }
    });

    for (const pilot of pilots) {
      const existingMembership = await prisma.communityMember.findUnique({
        where: {
          communityId_userId: {
            communityId: defaultCommunity.id,
            userId: pilot.id
          }
        }
      });

      if (!existingMembership) {
        await prisma.communityMember.create({
          data: {
            communityId: defaultCommunity.id,
            userId: pilot.id,
            role: 'member'
          }
        });
        
        await prisma.community.update({
          where: { id: defaultCommunity.id },
          data: { memberCount: { increment: 1 } }
        });
        console.log(`✅ Pilot ${pilot.fullName} joined default community`);
      }
    }

    console.log('');
    console.log('🎉 Database seeding completed successfully!');
    console.log('');
    console.log('📋 Default Community Details:');
    console.log(`   ID: ${defaultCommunity.id}`);
    console.log(`   Name: ${defaultCommunity.name}`);
    console.log(`   Categories: ${categories.length}`);
    console.log('');
    console.log('👤 Admin Credentials:');
    console.log('   Email: admin@hubpilot.com');
    console.log('   Password: Admin@123');
    console.log('');
  } catch (error) {
    console.error('❌ Error seeding database:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

seed()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
