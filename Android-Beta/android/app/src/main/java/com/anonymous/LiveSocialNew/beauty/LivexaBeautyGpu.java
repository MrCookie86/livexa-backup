package com.anonymous.LiveSocialNew.beauty;

import android.graphics.Matrix;
import android.opengl.GLES20;

import livekit.org.webrtc.VideoFrame;
import livekit.org.webrtc.VideoFrameDrawer;
import livekit.org.webrtc.GlRectDrawer;
import livekit.org.webrtc.GlTextureFrameBuffer;
import livekit.org.webrtc.TextureBufferImpl;
import livekit.org.webrtc.SurfaceTextureHelper;
import livekit.org.webrtc.YuvConverter;

public final class LivexaBeautyGpu {

    private GlRectDrawer drawer;
    private GlTextureFrameBuffer input;

    public int prepare(VideoFrame.TextureBuffer texture) {
        if (drawer == null) {
            drawer = new GlRectDrawer();
        }

        if (input == null) {
            input = new GlTextureFrameBuffer(GLES20.GL_RGBA);
        }

        int width = texture.getWidth();
        int height = texture.getHeight();

        int[] previous = new int[1];

        GLES20.glGetIntegerv(
            GLES20.GL_FRAMEBUFFER_BINDING, previous, 0
        );

        int[] viewport = new int[4];
        GLES20.glGetIntegerv(
            GLES20.GL_VIEWPORT, viewport, 0
        );

        try {
            input.setSize(width, height);

            GLES20.glBindFramebuffer(
                GLES20.GL_FRAMEBUFFER,
                input.getFrameBufferId()
            );

            VideoFrameDrawer.drawTexture(
                drawer,
                texture,
                new Matrix(),
                width, height,
                0, 0, width, height
            );

            return input.getTextureId();

        } finally {
            GLES20.glBindFramebuffer(
                GLES20.GL_FRAMEBUFFER, previous[0]
            );

            GLES20.glViewport(
                viewport[0], viewport[1],
                viewport[2], viewport[3]
            );
        }
    }

    public void release() {
        if (input != null) {
            input.release();
            input = null;
        }

        if (drawer != null) {
            drawer.release();
            drawer = null;
        }
    }
}
