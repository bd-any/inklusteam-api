import { UsersController } from '../src/modules/users/users.controller';

describe('UsersController', () => {
  it('retrieves the authenticated user profile with the current user id', async () => {
    const usersService = {
      getProfile: jest.fn().mockResolvedValue({
        id: 'student-1',
        email: 'student1@inklusteam.uz',
      }),
    };
    const configService = {
      get: jest.fn(),
    };

    const controller = new UsersController(usersService as any, configService as any);
    const result = await controller.getMe({
      sub: 'student-1',
      email: 'student1@inklusteam.uz',
      roles: ['student'],
    });

    expect(usersService.getProfile).toHaveBeenCalledWith('student-1');
    expect(result.email).toBe('student1@inklusteam.uz');
  });
});
