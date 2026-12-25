import { auth, currentUser } from "@clerk/nextjs/server";
import { prisma } from "../lib/db";

export const checkUser = async () => {
  // 1. Read local session JWT in ~0ms (zero external network fetch!)
  const { userId } = await auth();
  if (!userId) return null;

  // 2. Fast database lookup—succeeds immediately for all existing users
  const loggedInUser = await prisma.user.findUnique({
    where: { clerkId: userId },
  });

  if (loggedInUser) {
    return loggedInUser;
  }

  // 3. Only call Clerk's REST API once on a user's very first sign-in
  const user = await currentUser();
  if (!user) return null;

  const emailAddress = user.emailAddresses?.[0]?.emailAddress;
  if (!emailAddress) {
    throw new Error("No primary email address found for this Clerk user.");
  }

  const fullName = `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim();

  return prisma.user.create({
    data: { clerkId: user.id, email: emailAddress, fullName },
  });
};
