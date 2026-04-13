import { Controller, Get, Req } from '@nestjs/common';

import { Roles } from '../common/roles.decorator';
import { UsersService } from './users.service';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  me(@Req() req: { user: { id: string } }) {
    return this.usersService.me(req.user.id);
  }

  @Get()
  @Roles('admin', 'manager')
  list() {
    return this.usersService.listUsers();
  }
}
