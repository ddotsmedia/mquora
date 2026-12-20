import { Controller, Get, Post, Patch, Delete, Body, Param, Query, UseGuards, Req } from '@nestjs/common'; // Query still used by findByPost
import { Request } from 'express';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { UserThrottleGuard } from '../guards/user-throttle.guard';
import { OptionalJwtGuard } from '../guards/optional-jwt.guard';
import { AnswersService } from './answers.service';
import { CreateAnswerDto, VoteAnswerDto } from './dto/create-answer.dto';

@Controller('api/v1')
export class AnswersController {
  constructor(private answersService: AnswersService) {}

  @Get('posts/:postId/answers')
  @UseGuards(OptionalJwtGuard)
  async findByPost(@Param('postId') postId: string, @Query('cursor') cursor?: string, @Query('limit') limit?: string, @Query('sort') sort?: string, @Req() req?: Request) {
    const viewerId = (req?.user as Record<string, unknown> | undefined)?.id as string | undefined;
    return this.answersService.findByPost(postId, cursor, limit ? parseInt(limit, 10) : 20, sort, viewerId);
  }

  @Get('posts/:postId/answer-summary')
  async getAnswerSummary(@Param('postId') postId: string) {
    const summary = await this.answersService.getAnswerSummary(postId);
    return { summary };
  }

  @Patch('answers/:id')
  @UseGuards(JwtAuthGuard)
  async update(@Param('id') id: string, @Body() body: { body: string }, @Req() req: Request) {
    const userId = (req.user as Record<string, unknown>).id as string;
    return this.answersService.updateAnswer(id, body?.body ?? '', userId);
  }

  @Post('answers/:id/pin')
  @UseGuards(JwtAuthGuard)
  async pin(@Param('id') id: string, @Body() body: { pinned: boolean }, @Req() req: Request) {
    const userId = (req.user as Record<string, unknown>).id as string;
    return this.answersService.setPinned(id, body?.pinned === true, userId);
  }

  @Post('answers/:id/edit-suggestions')
  @UseGuards(JwtAuthGuard)
  async suggestEdit(@Param('id') id: string, @Body() body: { body?: string }, @Req() req: Request) {
    return this.answersService.suggestEdit(id, (req.user as Record<string, unknown>).id as string, body?.body ?? '');
  }

  @Get('answers/:id/edit-suggestions')
  @UseGuards(JwtAuthGuard)
  async listEditSuggestions(@Param('id') id: string, @Req() req: Request) {
    return this.answersService.listEditSuggestions(id, (req.user as Record<string, unknown>).id as string);
  }

  @Post('answers/:id/edit-suggestions/:suggestionId/decide')
  @UseGuards(JwtAuthGuard)
  async decideEditSuggestion(@Param('id') id: string, @Param('suggestionId') suggestionId: string, @Body() body: { accept?: boolean }, @Req() req: Request) {
    return this.answersService.decideEditSuggestion(id, suggestionId, (req.user as Record<string, unknown>).id as string, body?.accept === true);
  }

  @Get('answers/:id/revisions')
  async revisions(@Param('id') id: string) {
    return this.answersService.listRevisions(id);
  }

  @Post('posts/:postId/answers')
  @UseGuards(JwtAuthGuard, UserThrottleGuard)
  @Throttle({ default: { limit: 10, ttl: 60000 } }) // anti-spam: 10 answers a minute
  async create(@Param('postId') postId: string, @Body() dto: CreateAnswerDto, @Req() req: Request) {
    const authorId = (req.user as Record<string, unknown>).id as string;
    return this.answersService.create(postId, dto, authorId);
  }

  @Post('answers/:id/accept')
  @UseGuards(JwtAuthGuard)
  async accept(@Param('id') id: string, @Req() req: Request) {
    const requesterId = (req.user as Record<string, unknown>).id as string;
    return this.answersService.accept(id, requesterId);
  }

  @Delete('answers/:id')
  @UseGuards(JwtAuthGuard)
  async delete(@Param('id') id: string, @Req() req: Request) {
    const authorId = (req.user as Record<string, unknown>).id as string;
    return this.answersService.softDelete(id, authorId);
  }

  @Post('answers/:id/vote')
  @UseGuards(JwtAuthGuard)
  async vote(@Param('id') id: string, @Body() dto: VoteAnswerDto, @Req() req: Request) {
    const userId = (req.user as Record<string, unknown>).id as string;
    return this.answersService.voteAnswer(id, userId, dto.type);
  }

  @Post('answers/:id/helpful')
  @UseGuards(JwtAuthGuard)
  async markHelpful(@Param('id') id: string, @Req() req: Request) {
    return this.answersService.setHelpful(id, (req.user as Record<string, unknown>).id as string, true);
  }

  @Delete('answers/:id/helpful')
  @UseGuards(JwtAuthGuard)
  async unmarkHelpful(@Param('id') id: string, @Req() req: Request) {
    return this.answersService.setHelpful(id, (req.user as Record<string, unknown>).id as string, false);
  }

  @Delete('answers/:id/vote')
  @UseGuards(JwtAuthGuard)
  async removeVote(@Param('id') id: string, @Req() req: Request) {
    const userId = (req.user as Record<string, unknown>).id as string;
    await this.answersService.removeAnswerVote(id, userId);
    return { removed: true };
  }

  @Get('answers/:id/vote-status')
  @UseGuards(OptionalJwtGuard)
  async getVoteStatus(@Param('id') id: string, @Req() req: Request) {
    const userId = (req.user as Record<string, unknown> | undefined)?.id as string | undefined;
    return this.answersService.getAnswerVoteStatus(id, userId);
  }
}
