import {
  Controller, Get, Post, Patch, Delete, Param, Body, Query, HttpCode, HttpStatus, UploadedFile, UseInterceptors, BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiConsumes, ApiBody } from '@nestjs/swagger';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { ProductsService } from './products.service';
import { CreateProductDto, UpdateProductDto } from './dto/create-product.dto';
import { QueryProductsDto } from './dto/query-products.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { Public } from '../common/decorators/public.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { UserRole } from '@prisma/client';
import { ArrayUnique, IsArray, IsString } from 'class-validator';

class ReorderProductImagesDto {
  @IsArray() @ArrayUnique() @IsString({ each: true }) imageIds!: string[];
}

@ApiTags('Products')
@ApiBearerAuth()
@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  /** Public product catalogue */
  @Public()
  @Get()
  @ApiOperation({ summary: 'List active products with filtering and pagination' })
  findAll(@Query() query: QueryProductsDto) {
    return this.productsService.findAll(query);
  }

  @Public()
  @Get('categories')
  @ApiOperation({ summary: 'List active product categories' })
  listCategories() {
    return this.productsService.listCategories();
  }

  @Public()
  @Get('brands')
  @ApiOperation({ summary: 'List active marketplace brands' })
  listBrands() {
    return this.productsService.listBrands();
  }

  @Public()
  @Get('facets')
  @ApiOperation({ summary: 'Get available filter facets for the marketplace (origins, certifications, seller types)' })
  facets() {
    return this.productsService.listFacets();
  }

  /** Supplier: get own products */
  @Get('mine')
  @Roles(UserRole.SELLER)
  @ApiOperation({ summary: 'Get authenticated supplier\'s own products' })
  getMyProducts(@CurrentUser() user: JwtPayload, @Query() query: QueryProductsDto) {
    return this.productsService.getMyProducts(user, query);
  }

  @Get('mine/:id')
  @Roles(UserRole.SELLER)
  @ApiOperation({ summary: 'Get a seller-owned product including draft editing fields' })
  getMyProduct(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.productsService.getMyProduct(id, user);
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Get product details by ID' })
  findOne(@Param('id') id: string) {
    return this.productsService.findPublicOne(id);
  }

  @Post()
  @Roles(UserRole.SELLER)
  @ApiOperation({ summary: 'Create a new product (supplier only)' })
  create(@Body() dto: CreateProductDto, @CurrentUser() user: JwtPayload) {
    return this.productsService.create(dto, user);
  }

  @Post(':id/images')
  @Roles(UserRole.SELLER)
  @UseInterceptors(FileInterceptor('image', { limits: { fileSize: 5 * 1024 * 1024 } }))
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', properties: { image: { type: 'string', format: 'binary' } } } })
  addImage(@Param('id') id: string, @UploadedFile() file: Express.Multer.File, @CurrentUser() user: JwtPayload) {
    if (!file) throw new BadRequestException('No image file provided.');
    return this.productsService.addImage(id, file, user);
  }

  @Patch(':id/images/order')
  @Roles(UserRole.SELLER)
  reorderImages(@Param('id') id: string, @Body() dto: ReorderProductImagesDto, @CurrentUser() user: JwtPayload) {
    return this.productsService.reorderImages(id, dto.imageIds, user);
  }

  @Patch(':id/images/:imageId')
  @Roles(UserRole.SELLER)
  @UseInterceptors(FileInterceptor('image', { limits: { fileSize: 5 * 1024 * 1024 } }))
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', properties: { image: { type: 'string', format: 'binary' } } } })
  replaceImage(@Param('id') id: string, @Param('imageId') imageId: string, @UploadedFile() file: Express.Multer.File, @CurrentUser() user: JwtPayload) {
    if (!file) throw new BadRequestException('No image file provided.');
    return this.productsService.replaceImage(id, imageId, file, user);
  }

  @Delete(':id/images/:imageId')
  @Roles(UserRole.SELLER)
  removeImage(@Param('id') id: string, @Param('imageId') imageId: string, @CurrentUser() user: JwtPayload) {
    return this.productsService.removeImage(id, imageId, user);
  }

  @Patch(':id')
  @Roles(UserRole.SELLER, UserRole.SUPER_ADMIN, UserRole.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Update product (supplier owner or admin)' })
  update(
    @Param('id') id: string,
    @Body() dto: UpdateProductDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.productsService.update(id, dto, user);
  }

  @Post(':id/publish')
  @Roles(UserRole.SELLER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Submit product for admin approval' })
  publish(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.productsService.publish(id, user);
  }

  @Delete(':id')
  @Roles(UserRole.SELLER)
  @ApiOperation({ summary: 'Archive product (soft delete)' })
  archive(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.productsService.archive(id, user);
  }
}
