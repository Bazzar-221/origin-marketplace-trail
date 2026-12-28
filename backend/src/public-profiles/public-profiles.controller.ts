import { Controller, Get, Post, Delete, Param, Query } from '@nestjs/common';
import { IsIn, IsInt, IsNumber, IsOptional, IsString, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../common/decorators/public.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { PublicProfilesService } from './public-profiles.service';

class ProductPageQuery {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(48) limit = 20;
  @IsOptional() @IsString() q?: string;
  @IsOptional() @IsString() categoryId?: string;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) minPrice?: number;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) maxPrice?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(5) minRating?: number;
  @IsOptional() @IsIn(['newest', 'price_asc', 'price_desc']) sort: 'newest' | 'price_asc' | 'price_desc' = 'newest';
}

@ApiTags('Public profiles')
@ApiBearerAuth()
@Controller()
export class PublicProfilesController {
  constructor(private readonly profiles: PublicProfilesService) {}

  @Public()
  @Get('sellers/:slug/storefront')
  @ApiOperation({ summary: 'Read an approved seller storefront' })
  sellerStorefront(@Param('slug') slug: string, @CurrentUser() user?: JwtPayload) {
    return this.profiles.sellerStorefront(slug, user?.sub);
  }

  @Public()
  @Get('sellers/:slug/products')
  sellerProducts(@Param('slug') slug: string, @Query() query: ProductPageQuery) {
    return this.profiles.sellerProducts(slug, query);
  }

  @Public()
  @Get('sellers/:slug/reviews')
  sellerReviews(@Param('slug') slug: string, @Query('page') page = '1', @Query('limit') limit = '20') {
    return this.profiles.sellerReviews(slug, Number(page), Number(limit));
  }

  @Public()
  @Get('brands/:slug/products')
  brandProducts(@Param('slug') slug: string, @Query() query: ProductPageQuery) {
    return this.profiles.brandProducts(slug, query);
  }

  @Public()
  @Get('brands/:slug')
  brand(@Param('slug') slug: string) {
    return this.profiles.brand(slug);
  }

  @Public()
  @Get('artisans/:slug')
  artisan(@Param('slug') slug: string) {
    return this.profiles.artisan(slug);
  }

  @Get('users/me/following')
  @ApiOperation({ summary: 'List followed approved sellers for the authenticated user' })
  following(@CurrentUser() user: JwtPayload) {
    return this.profiles.following(user.sub);
  }

  @Post('sellers/:sellerId/follow')
  follow(@Param('sellerId') sellerId: string, @CurrentUser() user: JwtPayload) {
    return this.profiles.follow(user.sub, sellerId);
  }

  @Delete('sellers/:sellerId/follow')
  unfollow(@Param('sellerId') sellerId: string, @CurrentUser() user: JwtPayload) {
    return this.profiles.unfollow(user.sub, sellerId);
  }
}
