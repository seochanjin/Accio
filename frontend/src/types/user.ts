import { RecentlyViewedEntry } from "./product";

// 복잡한 판매자 정보 분리
export interface SellerInfo {
    businessName?: string;
    businessNumber?: string;
    registeredAt?: string;
    contactEmail?: string;
    contactPhone?: string;
    settlementAccount?: {
        bankName?: string;
        accountNumber?: string;
        accountHolder?: string;
    };
    deliverySettings?: {
        baseDeliveryFee?: number;
        freeDeliveryMinAmount?: number;
        returnExchangeDeliveryFee?: number;
    };
    notificationSettings?: {
        newOrderAlert?: boolean;
        lowStockAlert?: boolean;
        settlementAlert?: boolean;
    };
    aiAutomationSettings?: {
        priceOptimization?: boolean;
        stockAlert?: boolean;
        promotionRecommendation?: boolean;
        fraudDetection?: boolean;
    };
}

export interface User {
    id: string;
    email: string;
    name: string;
    phone: string;
    address: string;
    points?: number;
    recentlyViewed?: RecentlyViewedEntry[];
    isSeller?: boolean;
    sellerInfo?: SellerInfo; // 깔끔해짐
}