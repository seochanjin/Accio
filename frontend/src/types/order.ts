import { Product } from "./product";

export interface CartItem {
    id?: string;
    productId: string;
    product?: Product; // product.ts에서 가져옴
    quantity: number;
    selectedColor?: string;
    selectedSize?: string;
    priceSnapshot?: number;
    nameSnapshot?: string;
    imageSnapshot?: string;
}

export interface Order {
    id: string;
    date: string;
    items: CartItem[];
    total: number;
    status: "배송 준비중" | "배송 중" | "배송 완료";
    address: string;
}

export interface WishlistItem {
    wishlist_id: string;
    product: Product;
    added_at: string | null;
}

export interface PaymentResult {
    orderId: string;
    totalAmount: number;
    method: string;
    approvedAt: string;
    status?: string;
}