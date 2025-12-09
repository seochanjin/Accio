import { CartItem, Product } from "../types"; // 방금 정리한 types에서 가져오기

// 1. 카트 아이템의 고유 키 생성 (상품ID + 옵션)
export const getCartKey = (item: { productId: string; selectedColor?: string | null; selectedSize?: string | null }) =>
    `${item.productId}|${item.selectedColor ?? ""}|${item.selectedSize ?? ""}`;

// 2. 상품 객체 깊은 복사 (참조 문제 방지)
export const cloneProduct = (product?: Product) =>
    product ? { ...product, images: Array.isArray(product.images) ? [...product.images] : [] } : undefined;

// 3. 카트 아이템 배열 깊은 복사
export const cloneCart = (items: CartItem[]) =>
    items.map((item) => ({
        ...item,
        product: cloneProduct(item.product),
    }));

// 4. 서버 전송용 데이터로 변환 (불필요한 필드 제거)
export const buildCartItemPayload = (item: CartItem) => ({
    productId: item.productId,
    quantity: item.quantity,
    selectedColor: item.selectedColor,
    selectedSize: item.selectedSize,
    priceSnapshot: item.priceSnapshot ?? item.product?.price,
    nameSnapshot: item.nameSnapshot ?? item.product?.name,
    imageSnapshot:
        item.imageSnapshot ??
        item.product?.image ??
        item.product?.images?.[0] ??
        undefined,
});

// 5. 두 장바구니 병합 로직 (로그인 시 로컬+서버 병합용)
export const mergeCartEntries = (base: CartItem[], extras: CartItem[]): CartItem[] => {
    const map = new Map<string, CartItem>();

    base.forEach((item) => {
        map.set(getCartKey(item), {
            ...item,
            product: cloneProduct(item.product),
        });
    });

    extras.forEach((item) => {
        const key = getCartKey(item);
        const existing = map.get(key);
        if (existing) {
            existing.quantity += item.quantity;
            if (item.priceSnapshot) existing.priceSnapshot = item.priceSnapshot;
            if (item.nameSnapshot) existing.nameSnapshot = item.nameSnapshot;
            if (item.imageSnapshot) existing.imageSnapshot = item.imageSnapshot;
            if (!existing.product && item.product) existing.product = cloneProduct(item.product);
        } else {
            map.set(key, {
                ...item,
                product: cloneProduct(item.product),
            });
        }
    });

    return Array.from(map.values());
};