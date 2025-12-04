import { PrismaClient } from '../node_modules/@prisma/client';

const prisma = new PrismaClient();

const samplePosts = [
  {
    content: "🚀 Just launched my first AI-powered trading bot! It's been analyzing market trends for the past 3 months and showing some promising results. Anyone else working on algorithmic trading?",
    type: 'discussion',
    subCategory: 'discussions',
    categorySlug: 'ai'
  },
  {
    content: "💰 Best practices for managing portfolio risk in volatile markets? I'm currently using the 60/40 stocks/bonds split but wondering if there's a better approach in 2025.",
    type: 'discussion',
    subCategory: 'discussions',
    categorySlug: 'finance'
  },
  {
    content: "📊 Tesla stock analysis: After the recent earnings report, what's your take on TSLA for the next quarter? I'm seeing mixed signals from technical indicators.",
    type: 'discussion',
    subCategory: 'discussions',
    categorySlug: 'stocks'
  },
  {
    content: "🎯 Startup founders: How do you balance product development with customer acquisition? We're at the pre-seed stage and finding it challenging to do both effectively.",
    type: 'discussion',
    subCategory: 'discussions',
    categorySlug: 'startup'
  },
  {
    content: "₿ Bitcoin just hit a new all-time high! This bull run feels different from 2021. What's your target price for BTC by end of 2025?",
    type: 'discussion',
    subCategory: 'discussions',
    categorySlug: 'crypto'
  },
  {
    content: "🏛️ The impact of new fiscal policies on retail investors - A deep dive into how recent government decisions are affecting our investment strategies.",
    type: 'discussion',
    subCategory: 'discussions',
    categorySlug: 'politics'
  },
  {
    content: "💹 Value investing in the age of AI: Are traditional metrics like P/E ratio still relevant when evaluating tech companies? Let's discuss Graham's principles vs modern analysis.",
    type: 'discussion',
    subCategory: 'discussions',
    categorySlug: 'investing'
  },
  {
    content: "📈 Day trading psychology: The biggest lesson I learned after losing $5K in a single day. Discipline and risk management are everything!",
    type: 'discussion',
    subCategory: 'discussions',
    categorySlug: 'trading'
  },
  {
    content: "🏥 Healthcare stocks to watch in 2025: With the aging population and AI integration in medical diagnosis, which companies are you bullish on?",
    type: 'discussion',
    subCategory: 'discussions',
    categorySlug: 'health'
  },
  {
    content: "🎓 Free Webinar: Introduction to Technical Analysis - Learn how to read candlestick patterns and identify support/resistance levels. Join us this Friday!",
    type: 'webinar',
    subCategory: 'events',
    categorySlug: 'all'
  },
  {
    content: "📚 New lesson series starting next week: \"From Zero to Profitable Trader\" - A 6-week course covering fundamentals, technical analysis, and risk management. Early bird discount available!",
    type: 'lesson',
    subCategory: 'lessons',
    categorySlug: 'trading'
  },
  {
    content: "🎙️ Podcast Episode 45: Interview with a $10M portfolio manager - He shares his top 3 strategies for consistent returns in any market condition. Link in comments!",
    type: 'podcast',
    subCategory: 'discussions',
    categorySlug: 'investing'
  }
];

async function seedPosts() {
  try {
    console.log('🌱 Starting to seed posts...');

    // Get default community
    const defaultCommunity = await prisma.community.findFirst({
      where: { isDefaultCommunity: true },
      include: {
        categories: true
      }
    });

    if (!defaultCommunity) {
      console.error('❌ Default community not found. Please run the main seed script first.');
      return;
    }

    console.log(`✅ Found default community: ${defaultCommunity.name}`);

    // Get admin user
    const adminUser = await prisma.user.findFirst({
      where: { email: 'admin@hubpilot.com' }
    });

    if (!adminUser) {
      console.error('❌ Admin user not found. Please run the main seed script first.');
      return;
    }

    console.log(`✅ Found admin user: ${adminUser.fullName}`);

    // Create posts
    for (const postData of samplePosts) {
      const category = defaultCommunity.categories.find(
        cat => cat.slug === postData.categorySlug
      );

      if (!category) {
        console.log(`⚠️  Category ${postData.categorySlug} not found, skipping post`);
        continue;
      }

      const existingPost = await prisma.post.findFirst({
        where: {
          content: postData.content,
          communityId: defaultCommunity.id
        }
      });

      if (existingPost) {
        console.log(`⏭️  Post already exists: "${postData.content.substring(0, 50)}..."`);
        continue;
      }

      await prisma.post.create({
        data: {
          content: postData.content,
          communityId: defaultCommunity.id,
          categoryId: category.id,
          authorId: adminUser.id,
          type: postData.type as any,
          subCategory: postData.subCategory as any,
          likeCount: Math.floor(Math.random() * 50),
          commentCount: Math.floor(Math.random() * 20),
          shareCount: Math.floor(Math.random() * 15),
          saveCount: Math.floor(Math.random() * 25)
        }
      });

      console.log(`✅ Created post: "${postData.content.substring(0, 50)}..."`);
    }

    console.log(`\n✨ Successfully seeded ${samplePosts.length} posts!`);
  } catch (error) {
    console.error('❌ Error seeding posts:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

seedPosts();
