import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // Create admin user
  const passwordHash = await bcrypt.hash('admin123', 12);

  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@prosp-auto.com' },
    update: {},
    create: {
      email: 'admin@prosp-auto.com',
      name: 'Admin',
      passwordHash,
      role: 'SUPER_ADMIN',
    },
  });

  console.log('Created admin user:', adminUser.email);

  // Create default workspace
  const workspace = await prisma.workspace.upsert({
    where: { slug: 'demo-workspace' },
    update: {},
    create: {
      name: 'Demo Workspace',
      slug: 'demo-workspace',
      plan: 'PRO',
      members: {
        create: {
          userId: adminUser.id,
          role: 'OWNER',
        },
      },
    },
  });

  console.log('Created workspace:', workspace.name);

  // Create sample niches
  const niches = [
    {
      name: 'Clínicas Odontológicas',
      description: 'Dentistas, ortodontistas e clínicas de estética dental',
      keywords: ['dentista', 'clínica odontológica', 'ortodontia', 'implante dentário'],
    },
    {
      name: 'Restaurantes',
      description: 'Restaurantes, bares e lanchonetes',
      keywords: ['restaurante', 'bar', 'lanchonete', 'pizzaria', 'hamburgueria'],
    },
    {
      name: 'Academias',
      description: 'Academias de ginástica, crossfit e estúdios de pilates',
      keywords: ['academia', 'crossfit', 'pilates', 'personal trainer', 'fitness'],
    },
    {
      name: 'Salões de Beleza',
      description: 'Salões de beleza, barbearias e clínicas de estética',
      keywords: ['salão de beleza', 'barbearia', 'cabeleireiro', 'estética', 'manicure'],
    },
    {
      name: 'Imobiliárias',
      description: 'Imobiliárias e corretores de imóveis',
      keywords: ['imobiliária', 'corretor de imóveis', 'construtora', 'apartamento'],
    },
  ];

  for (const niche of niches) {
    await prisma.niche.upsert({
      where: {
        workspaceId_name: {
          workspaceId: workspace.id,
          name: niche.name,
        },
      },
      update: {},
      create: {
        ...niche,
        workspaceId: workspace.id,
      },
    });
  }

  console.log('Created sample niches');

  console.log('Seeding completed!');
  console.log('\nLogin credentials:');
  console.log('Email: admin@prosp-auto.com');
  console.log('Password: admin123');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
