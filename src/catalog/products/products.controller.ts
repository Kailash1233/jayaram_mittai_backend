import { Controller, Get, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ProductsService } from './products.service.js';

@Controller('api/catalog')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}
  @Get('products')
  @Throttle({ default: { limit: 300, ttl: 60_000 } })
  getProducts() {
    return this.productsService.getProducts();
  }
  //api/catalog/products/search?categorySlug=desserts&productId=royal-rasamalai
  @Get('products/search')
  @Throttle({ default: { limit: 300, ttl: 60_000 } })
  async findByProductId(
    @Query('categorySlug') categorySlug: string,
    @Query('productId') productId: string,
  ) {
    return this.productsService.findProductById(categorySlug, productId);
  }
}
