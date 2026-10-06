import prisma from "@/lib/db";
import { ProductClient } from "@/components/product/ProductClient";
import { notFound } from "next/navigation";
import { toStoreProduct } from "@/lib/product-mapper";

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  
  const dbProduct = await prisma.product.findUnique({
    where: { slug },
    include: { category: true, variants: true },
  });

  if (!dbProduct || !dbProduct.isActive || dbProduct.deletedAt) {
    notFound();
  }

  const product = toStoreProduct(dbProduct);

  // Get related products
  const dbRelated = await prisma.product.findMany({
    where: {
      categoryId: dbProduct.categoryId,
      id: { not: dbProduct.id },
      stock: { gt: 0 },
      isActive: true,
      deletedAt: null,
    },
    include: { category: true, variants: true },
    take: 4,
  });

  const relatedProducts = dbRelated.map(toStoreProduct);

  return <ProductClient product={product} relatedProducts={relatedProducts} />;
}

export async function generateStaticParams() {
  try {
    const products = await prisma.product.findMany({
      where: { isActive: true, deletedAt: null },
      select: { slug: true },
    });

    return products.map((product) => ({
      slug: product.slug,
    }));
  } catch (error) {
    console.warn("Skipping static params generation (DB not connected yet)");
    return [];
  }
}
