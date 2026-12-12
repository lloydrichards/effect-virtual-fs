import type { GetObjectCommand, GetObjectCommandOutput, PutObjectCommand } from "@aws-sdk/client-s3"
import { vi } from "@effect/vitest"

type Response = Pick<GetObjectCommandOutput, "ContentLength" | "ETag" | "Metadata"> & {
  Body?: Partial<NonNullable<GetObjectCommandOutput["Body"]>>
}

// The transport calls S3Client.send(command). The SDK's last overload returns void to callback callers.
export const spyOnS3Send = (client: {
  send(command: GetObjectCommand | PutObjectCommand): Promise<Response>
}) => vi.spyOn(client, "send")
