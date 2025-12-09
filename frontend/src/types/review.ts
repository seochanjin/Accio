export interface ReviewCategoryAspect {
    sentiment?: string;
    score?: number;
    keywords?: string[];
}

export interface ReviewCategories {
    sentiment?: string;
    confidence?: number;
    topics?: string[];
    aspects?: Record<string, ReviewCategoryAspect>;
}

export interface Review {
    reviewId: string;
    productId: string;
    userId: string;
    userName: string;
    rating: number;
    content?: string | null;
    images: string[];
    createdAt: string;
    updatedAt: string;
    helpful: number;
    isHelpful?: boolean;
    status: "active" | "deleted";
    productName?: string;
    productImage?: string;
    productPrice?: number;
    categories?: ReviewCategories;
}

export interface ReviewCreateRequest {
    rating: number;
    content?: string;
    images?: string[];
}

export interface ReviewUpdateRequest {
    rating?: number;
    content?: string;
    images?: string[];
}

export interface RatingDistribution {
    score: number;
    count: number;
    percentage: number;
}

export interface TopicDistribution {
    topic: string;
    count: number;
}

export interface ReviewListResponse {
    total: number;
    reviews: Review[];
    ratingDistribution?: RatingDistribution[];
    topicDistribution?: TopicDistribution[];
}

export interface HelpfulResponse {
    success: boolean;
    helpful: number;
    isHelpful: boolean;
}