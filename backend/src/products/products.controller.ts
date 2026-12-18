import {
  Controller, Get, Post, Patch, Delete, Param, Body, Query, HttpCode, HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { ProductsService } from './products.service';
import { CreateProductDto } from './dto/create-product.dto';
import { QueryProductsDto } from './dto/query-products.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { Public } from '../common/decorators/public.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { UserRole } from '@prisma/client';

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

  /** Supplier: get own products */
  @Get('mine')
  @Roles(UserRole.SELLER)
  @ApiOperation({ summary: 'Get authenticated supplier\'s own products' })
  getMyProducts(@CurrentUser() user: JwtPayload, @Query() query: QueryProductsDto) {
    return this.productsService.getMyProducts(user, query);
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Get product details by ID' })
  findOne(@Param('id') id: string) {
    return this.productsService.findOne(id);
  }

  @Post()
  @Roles(UserRole.SELLER)
  @ApiOperation({ summary: 'Create a new product (supplier only)' })
  create(@Body() dto: CreateProductDto, @CurrentUser() user: JwtPayload) {
    return this.productsService.create(dto, user);
  }

  @Patch(':id')
  @Roles(UserRole.SELLER, UserRole.SUPER_ADMIN, UserRole.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Update product (supplier owner or admin)' })
  update(
    @Param('id') id: string,
    @Body() dto: Partial<CreateProductDto>,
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
