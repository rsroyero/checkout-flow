import { Controller, Get, Param } from '@nestjs/common';
import { ApiNotFoundResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { GetProductUseCase } from '../../../application/use-cases/get-product.use-case';
import { ListProductsUseCase } from '../../../application/use-cases/list-products.use-case';
import { ProductResponse } from './dto/product.response';

@ApiTags('products')
@Controller('products')
export class ProductsController {
  constructor(
    private readonly listProducts: ListProductsUseCase,
    private readonly getProduct: GetProductUseCase,
  ) {}

  @Get()
  @ApiOkResponse({ type: [ProductResponse] })
  async findAll(): Promise<ProductResponse[]> {
    const products = await this.listProducts.execute();
    return products.map((product) => new ProductResponse(product));
  }

  @Get(':id')
  @ApiOkResponse({ type: ProductResponse })
  @ApiNotFoundResponse({ description: 'El producto no existe' })
  async findOne(@Param('id') id: string): Promise<ProductResponse> {
    return new ProductResponse(await this.getProduct.execute(id));
  }
}
