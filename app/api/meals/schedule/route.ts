import { NextRequest, NextResponse } from 'next/server';
import { getServerClient } from '@/libs/supabase/server';
import { generateGoogleCalendarUrl } from '@/utils/googleCalendar';
import { createClient } from '@supabase/supabase-js';
import { getErrorMessage } from '@/types/api';
import type { ApiErrorType } from '@/types/api';
import { isUuid } from '@/libs/slug';
import { privateNoStore, withCachePolicy } from '@/libs/http-cache';

const MEAL_TYPE_LABELS: Record<string, string> = {
  'pequeno-almoco': 'Pequeno Almoço',
  'almoco': 'Almoço',
  'brunch': 'Brunch',
  'lanche': 'Lanche',
  'jantar': 'Jantar',
  'ceia': 'Ceia'
};

function mealLabel(mealType: string): string {
  return MEAL_TYPE_LABELS[mealType] || mealType;
}

function computeCalendarUrl(
  restaurant: { name: string; location: string | null },
  label: string,
  mealDateTime: Date,
  durationMinutes: number | undefined,
  organizerName: string
): string {
  const endTime = new Date(mealDateTime.getTime() + (durationMinutes || 60) * 60 * 1000);
  return generateGoogleCalendarUrl({
    title: `${label} em ${restaurant.name}`,
    startDate: mealDateTime,
    endDate: endTime,
    description: `${label} reservado no restaurante ${restaurant.name}.\n\nOrganizado por ${organizerName}`,
    location: restaurant.location || restaurant.name
  });
}

async function sendMissingParticipantNotifications(
  supabase: any,
  scheduledMealId: string,
  missingUserIds: string[],
  organizerName: string,
  label: string,
  restaurantName: string
) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseServiceKey || missingUserIds.length === 0) return;

  const serviceSupabase = createClient(supabaseUrl, supabaseServiceKey);

  const notifications = missingUserIds.map((userId: string) => ({
    user_id: userId,
    type: 'meal_invitation',
    title: `Convite para ${label}`,
    message: `${organizerName} convidou-te para um(a) ${label} em ${restaurantName}`,
    link: `/meals/${scheduledMealId}`
  }));

  const { error: notifError } = await serviceSupabase
    .from('notifications')
    .insert(notifications);

  if (notifError) {
    console.error('Error sending notifications:', notifError);
  }
}

async function respondRepetition(
  supabase: any,
  existingMeal: any,
  user: any,
  participantUserIds: string[] | undefined
) {
  const { data: restaurant } = await supabase
    .from('restaurants')
    .select('id, name, location, description')
    .eq('id', existingMeal.restaurant_id)
    .single();

  if (!restaurant) {
    const errorType = 'NOT_FOUND' as ApiErrorType;
    return NextResponse.json(
      { error: getErrorMessage(errorType), code: errorType },
      { status: 404 }
    );
  }

  const { data: organizerProfile } = await supabase
    .from('profiles')
    .select('display_name, user_id_code')
    .eq('user_id', user.id)
    .single();

  const organizerName = organizerProfile?.display_name || 'Alguém';
  const label = mealLabel(existingMeal.meal_type);

  let missingUserIds: string[] = [];
  if (participantUserIds && participantUserIds.length > 0) {
    const { data: existingParticipants } = await supabase
      .from('meal_participants')
      .select('user_id')
      .eq('scheduled_meal_id', existingMeal.id);

    const existingIds = new Set((existingParticipants || []).map((p: any) => p.user_id));
    missingUserIds = participantUserIds.filter((userId: string) => !existingIds.has(userId));

    if (missingUserIds.length > 0) {
      const participantRecords = missingUserIds.map((userId: string) => ({
        scheduled_meal_id: existingMeal.id,
        user_id: userId,
        status: 'pending'
      }));

      const { error: participantsError } = await supabase
        .from('meal_participants')
        .insert(participantRecords);

      if (participantsError) {
        console.error('Error adding participants:', participantsError);
      }
    }
  }

  await sendMissingParticipantNotifications(
    supabase,
    existingMeal.id,
    missingUserIds,
    organizerName,
    label,
    restaurant.name
  );

  const mealDateTime = new Date(`${existingMeal.meal_date}T${existingMeal.meal_time}`);
  let calendarUrl = existingMeal.google_calendar_link;
  if (!calendarUrl) {
    calendarUrl = computeCalendarUrl(
      restaurant,
      label,
      mealDateTime,
      existingMeal.duration_minutes,
      organizerName
    );
    await supabase
      .from('scheduled_meals')
      .update({ google_calendar_link: calendarUrl })
      .eq('id', existingMeal.id);
  }

  return NextResponse.json({
    data: {
      ...existingMeal,
      restaurant: {
        name: restaurant.name,
        location: restaurant.location
      },
      googleCalendarLink: calendarUrl
    },
    message: 'Meal scheduled successfully'
  });
}

async function POSTHandler(request: NextRequest) {
  try {
    const response = new NextResponse();
    const supabase = await getServerClient(request, response) as any;

    if (!supabase) {
      const errorType = 'AUTHENTICATION_ERROR' as ApiErrorType;
      return NextResponse.json(
        { error: getErrorMessage(errorType), code: errorType },
        { status: 401 }
      );
    }

    // Get the authenticated user
    const {
      data: { user },
      error: authError
    } = await supabase.auth.getUser();

    if (authError || !user) {
      const errorType = 'AUTHENTICATION_ERROR' as ApiErrorType;
      return NextResponse.json(
        { error: getErrorMessage(errorType), code: errorType },
        { status: 401 }
      );
    }

    // Parse request body
    const body = await request.json();
    const {
      restaurantId,
      mealDate,
      mealTime,
      mealType,
      durationMinutes,
      participantUserIds,
      id: clientId
    } = body;

    // Validate required fields
    if (!restaurantId || !mealDate || !mealTime || !mealType) {
      const errorType = 'VALIDATION_ERROR' as ApiErrorType;
      return NextResponse.json(
        { error: getErrorMessage(errorType), code: errorType },
        { status: 400 }
      );
    }

    if (clientId !== undefined && clientId !== null) {
      if (typeof clientId !== 'string' || !isUuid(clientId)) {
        const errorType = 'VALIDATION_ERROR' as ApiErrorType;
        return NextResponse.json(
          { error: getErrorMessage(errorType), code: errorType },
          { status: 400 }
        );
      }
    }

    // A lost response means the meal may already exist: check before the
    // past-date validation so a retry across midnight still returns it.
    if (clientId) {
      const { data: existingMeal } = await supabase
        .from('scheduled_meals')
        .select('*')
        .eq('id', clientId)
        .maybeSingle();

      if (existingMeal) {
        if (existingMeal.organizer_id !== user.id) {
          return NextResponse.json(
            { error: 'Esta refeição já foi agendada.', code: 'VALIDATION_ERROR' },
            { status: 409 }
          );
        }
        return respondRepetition(supabase, existingMeal, user, participantUserIds);
      }
    }

    // Validate duration
    const duration = durationMinutes || 120;
    if (duration < 30 || duration > 480) {
      const errorType = 'VALIDATION_ERROR' as ApiErrorType;
      return NextResponse.json(
        { error: getErrorMessage(errorType), code: errorType },
        { status: 400 }
      );
    }

    // Validate date is not in the past
    const mealDateTime = new Date(`${mealDate}T${mealTime}`);
    const now = new Date();
    now.setMinutes(0, 0, 0);
    if (mealDateTime < now) {
      const errorType = 'VALIDATION_ERROR' as ApiErrorType;
      return NextResponse.json(
        { error: getErrorMessage(errorType), code: errorType },
        { status: 400 }
      );
    }

    // Get restaurant details
    const { data: restaurant, error: restaurantError } = await supabase
      .from('restaurants')
      .select('id, name, location, description')
      .eq('id', restaurantId)
      .single();

    if (restaurantError || !restaurant) {
      const errorType = 'NOT_FOUND' as ApiErrorType;
      return NextResponse.json(
        { error: getErrorMessage(errorType), code: errorType },
        { status: 404 }
      );
    }

    // Get organizer profile
    const { data: organizerProfile } = await supabase
      .from('profiles')
      .select('display_name, user_id_code')
      .eq('user_id', user.id)
      .single();

    // Create the scheduled meal
    const insertPayload: Record<string, unknown> = {
      restaurant_id: restaurantId,
      organizer_id: user.id,
      meal_date: mealDate,
      meal_time: mealTime,
      meal_type: mealType,
      duration_minutes: durationMinutes
    };
    if (clientId) insertPayload.id = clientId;

    const { data: scheduledMeal, error: mealError } = await supabase
      .from('scheduled_meals')
      .insert(insertPayload)
      .select()
      .single();

    if (mealError) {
      if (mealError.code === '23505' && clientId) {
        const { data: existingMeal } = await supabase
          .from('scheduled_meals')
          .select('*')
          .eq('id', clientId)
          .maybeSingle();

        if (existingMeal && existingMeal.organizer_id === user.id) {
          return respondRepetition(supabase, existingMeal, user, participantUserIds);
        }
        if (existingMeal) {
          return NextResponse.json(
            { error: 'Esta refeição já foi agendada.', code: 'VALIDATION_ERROR' },
            { status: 409 }
          );
        }
      }
      console.error('Error creating scheduled meal:', mealError);
      const errorType = 'DATABASE_ERROR' as ApiErrorType;
      return NextResponse.json(
        { error: getErrorMessage(errorType), code: errorType },
        { status: 500 }
      );
    }

    // Add participants if provided and send notifications
    if (participantUserIds && participantUserIds.length > 0) {
      const participantRecords = participantUserIds.map((userId: string) => ({
        scheduled_meal_id: scheduledMeal.id,
        user_id: userId,
        status: 'pending'
      }));

      const { error: participantsError } = await supabase
        .from('meal_participants')
        .insert(participantRecords);

      if (participantsError) {
        console.error('Error adding participants:', participantsError);
      }

      await sendMissingParticipantNotifications(
        supabase,
        scheduledMeal.id,
        participantUserIds,
        organizerProfile?.display_name || 'Alguém',
        mealLabel(mealType),
        restaurant.name
      );
    }

    // Generate Google Calendar URL
    const label = mealLabel(mealType);
    const calendarUrl = computeCalendarUrl(
      restaurant,
      label,
      mealDateTime,
      durationMinutes,
      organizerProfile?.display_name || 'FoodLister'
    );

    // Update the meal with the Google Calendar link
    await supabase
      .from('scheduled_meals')
      .update({ google_calendar_link: calendarUrl })
      .eq('id', scheduledMeal.id);

    return NextResponse.json({
      data: {
        ...scheduledMeal,
        restaurant: {
          name: restaurant.name,
          location: restaurant.location
        },
        googleCalendarLink: calendarUrl
      },
      message: 'Meal scheduled successfully'
    });

  } catch (error) {
    console.error('Error in schedule meal:', error);
    const errorType = 'INTERNAL_ERROR' as ApiErrorType;
    return NextResponse.json(
      { error: getErrorMessage(errorType), code: errorType },
      { status: 500 }
    );
  }
}

export const POST = withCachePolicy(privateNoStore, POSTHandler);