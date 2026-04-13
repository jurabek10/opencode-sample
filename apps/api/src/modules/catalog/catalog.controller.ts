import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import {
  categoryCreateSchema,
  categoryUpdateSchema,
  idParamSchema,
  productCreateSchema,
  productListQuerySchema,
  productUpdateSchema,
  productVariantCreateSchema,
  productVariantUpdateSchema,
} from '@repo/validation';
import { z } from 'zod';

import { Public } from '../common/public.decorator';
import { Roles } from '../common/roles.decorator';
import { withZodPipe } from '../common/zod-validation.pipe';
import { CatalogService } from './catalog.service';

@Controller('catalog')
export class CatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  @Get('categories')
  @Public()
  listCategories() {
    return this.catalogService.listCategories();
  }

  @Post('categories')
  @Roles('admin', 'manager')
  createCategory(@Body(withZodPipe(categoryCreateSchema)) body: z.infer<typeof categoryCreateSchema>) {
    return this.catalogService.createCategory(body);
  }

  @Patch('categories/:id')
  @Roles('admin', 'manager')
  updateCategory(
    @Param(withZodPipe(idParamSchema)) params: { id: string },
    @Body(withZodPipe(categoryUpdateSchema)) body: z.infer<typeof categoryUpdateSchema>,
  ) {
    return this.catalogService.updateCategory(params.id, body);
  }

  @Delete('categories/:id')
  @Roles('admin', 'manager')
  deleteCategory(@Param(withZodPipe(idParamSchema)) params: { id: string }) {
    return this.catalogService.deleteCategory(params.id);
  }

  @Get('products')
  @Public()
  listProducts(@Query(withZodPipe(productListQuerySchema)) query: z.infer<typeof productListQuerySchema>) {
    return this.catalogService.listProducts(query);
  }

  @Get('products/:id')
  @Public()
  getProductById(@Param(withZodPipe(idParamSchema)) params: { id: string }) {
    return this.catalogService.getProductById(params.id);
  }

  @Post('products')
  @Roles('admin', 'manager')
  createProduct(@Body(withZodPipe(productCreateSchema)) body: z.infer<typeof productCreateSchema>) {
    return this.catalogService.createProduct(body);
  }

  @Patch('products/:id')
  @Roles('admin', 'manager')
  updateProduct(
    @Param(withZodPipe(idParamSchema)) params: { id: string },
    @Body(withZodPipe(productUpdateSchema)) body: z.infer<typeof productUpdateSchema>,
  ) {
    return this.catalogService.updateProduct(params.id, body);
  }

  @Delete('products/:id')
  @Roles('admin', 'manager')
  deleteProduct(@Param(withZodPipe(idParamSchema)) params: { id: string }) {
    return this.catalogService.deleteProduct(params.id);
  }

  @Get('products/:id/variants')
  @Public()
  listVariants(@Param(withZodPipe(idParamSchema)) params: { id: string }) {
    return this.catalogService.listVariants(params.id);
  }

  @Post('products/:id/variants')
  @Roles('admin', 'manager')
  createVariant(
    @Param(withZodPipe(idParamSchema)) params: { id: string },
    @Body(withZodPipe(productVariantCreateSchema)) body: z.infer<typeof productVariantCreateSchema>,
  ) {
    return this.catalogService.createVariant(params.id, body);
  }

  @Patch('variants/:id')
  @Roles('admin', 'manager')
  updateVariant(
    @Param(withZodPipe(idParamSchema)) params: { id: string },
    @Body(withZodPipe(productVariantUpdateSchema)) body: z.infer<typeof productVariantUpdateSchema>,
  ) {
    return this.catalogService.updateVariant(params.id, body);
  }

  @Delete('variants/:id')
  @Roles('admin', 'manager')
  deleteVariant(@Param(withZodPipe(idParamSchema)) params: { id: string }) {
    return this.catalogService.deleteVariant(params.id);
  }
}
