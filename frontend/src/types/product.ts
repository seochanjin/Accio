// 순수한 상품 정보만 남김 (리팩토링됨)
export interface Product {
    id: string;
    name: string;
    price: number;
    originalPrice?: number;
    image: string;
    category: string;
    brand: string;
    rating: number;
    reviewCount: number;
    description: string;
    images: string[];
    colors?: string[];
    sizes?: string[];
    stock: number;
    createdAt?: string;
    detailImages?: string[];
    // ⚠️ 삭제된 필드: order_id, order_date, quantity (주문 정보는 order.ts로 이동)
}

export interface RecentlyViewedEntry {
    productId: string;
    viewedAt: string;
}