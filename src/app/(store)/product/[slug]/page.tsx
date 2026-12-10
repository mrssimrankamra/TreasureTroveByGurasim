import { cache } from "react";
import type { Metadata } from "next";
import prisma from "@/lib/db";
import { sweepExpiredHolds } from "@/lib/stock-reservation";
import { ProductClient } from "@/components/product/ProductClient";
import { notFound } from "next/navigation";
import { toStoreProduct } from "@/lib/product-mapper";
import { getFreeShippingThreshold } from "@/lib/settings";
import { inStockFirst } from "@/lib/stock";

const SITE_NAME = "Treasure Trove by Gurasim";

// The page shows "only N left" and the sold-out state, and stock changes whenever an order, a vault purchase or a
// cancellation happens. So it is rebuilt at most every 30 seconds (instead of for every visitor): a busy product costs one
// rebuild per half minute. Checkout always checks the real stock, so a slightly old count can't oversell.
export const revalidate = 30;

// Shared by generateMetadata and the page so the product is fetched once per request
const getProduct = cache(async (slug: string) => {
  await sweepExpiredHolds();
  const dbProduct = await prisma.product.findUnique({
    where: { slug },
    include: { category: true, subcategory: true, variants: true },
  });
  if (!dbProduct || !dbProduct.isActive || dbProduct.deletedAt) return null;
  return dbProduct;
});

function toMetaDescription(text: string | null | undefined): string | undefined {
  if (!text) return undefined;
  const plain = text.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  return plain.length > 160 ? `${plain.slice(0, 157).trimEnd()}...` : plain;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const dbProduct = await getProduct(slug);
  if (!dbProduct) return { title: "Product not found" };

  const product = toStoreProduct(dbProduct);
  const description =
    toMetaDescription(product.description) ??
    `Shop ${product.name} from ${SITE_NAME}. Anti-tarnish, water-resistant everyday jewelry.`;
  const image = product.images[0];
  const images = image ? [{ url: image, alt: product.name }] : undefined;

  return {
    title: product.name,
    description,
    alternates: { canonical: `/product/${product.slug}` },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      locale: "en_IN",
      title: `${product.name} | ${SITE_NAME}`,
      description,
      url: `/product/${product.slug}`,
      images,
    },
    twitter: {
      card: "summary_large_image",
      title: `${product.name} | ${SITE_NAME}`,
      description,
      images: image ? [image] : undefined,
    },
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  
  const dbProduct = await getProduct(slug);

  if (!dbProduct) {
    notFound();
  }

  const product = toStoreProduct(dbProduct);

  // Get related products
  const dbRelated = await prisma.product.findMany({
    where: {
      categoryId: dbProduct.categoryId,
      id: { not: dbProduct.id },
      isActive: true,
      deletedAt: null,
    },
    include: { category: true, variants: true },
    take: 12,
  });

  // Pieces that can still be bought first; sold-out ones follow, tagged as sold out
  const relatedProducts = inStockFirst(dbRelated).slice(0, 4).map(toStoreProduct);

  const freeShippingThreshold = await getFreeShippingThreshold();

  return <ProductClient product={product} relatedProducts={relatedProducts} freeShippingThreshold={freeShippingThreshold} />;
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
