---
title: Agentic Control of a Mobile Manipulator
description: I’m building an agent-controlled robot to help clean up my house.
date: 2026-11-18T12:00:00-05:00
image:
  src: /assets/images/triskel-teleoperation.webp
  alt: A MuJoCo digital twin with ghost commands, an operator wearing a Meta Quest headset, and views from the base and wrist cameras, shown at twice normal speed.
video: /assets/videos/triskel-teleoperation.mp4
resume:
  description: Developing an agent-controlled mobile manipulator to clean up toys in my house.
category: Projects
tags: [robotics, manipulation, computer vision]
links:
  - label: Robot source code
    href: https://github.com/dylanrandle/humanoid
  - label: "RAX paper — Scaling Online Exploration for Robot Agents"
    href: https://arxiv.org/abs/2610.22496
  - label: LeKiwi base design
    href: https://github.com/SIGRobotics-UIUC/LeKiwi
  - label: CDM-D405 depth model
    href: https://huggingface.co/depth-anything/camera-depth-model-d405
  - label: NVIDIA NanoSAM
    href: https://github.com/NVIDIA-AI-IOT/nanosam
---

## Agentic Harness

I want to be able to say “put the toy car back in the bin” and watch my robot figure out how. **I haven’t run the agent on the physical robot yet.** In the opening video, I’m controlling the arm and base with a pair of Meta Quest controllers. Check back here for the first runs with the agent in control.

My plan is to let a coding agent explore on the robot through the Model Context Protocol (MCP). It’ll have two sets of tools.

- **Observe.** Look through the base and wrist cameras, read depth, segment an object, and check the positions and orientations of the base and gripper.
- **Act.** Drive or turn the base, set the gripper’s target pose, and open or close the fingers.

For example, the agent could try lifting the car a few centimeters, look again, and check whether the car came with it. If the fingers came up empty, it could change the angle of approach and try again.

I’m borrowing the **code-as-policy** idea from Huang et al.’s RAX paper, _Scaling Online Exploration for Robot Agents_. After exploring, the agent would write a program that uses fresh observations to decide what to do next. That program could run the control loop in real time without waiting for a model response at every step.

### Results in simulation

In the run below, the agent spotted the green cube to its right and the pink bin to its left. It drove up to the cube, lined up the fingers using the wrist camera, then carried the cube back across the room.

<video playsinline loop muted preload="auto" poster="/assets/images/triskel-simulation.webp" aria-label="At 8× speed, the simulated base and wrist cameras show the robot lifting a green cube and releasing it into a pink bin." data-autoplay-video>
  <source src="/assets/videos/triskel-simulation.mp4" type="video/mp4" />
</video>

_MuJoCo at 8× speed with pauses removed. Watch the cube lift clear of the floor in the base camera on the left. The wrist camera on the right shows where it lands._

After opening the fingers, the agent checked the depth at the top of the cube and on the bin floor beside it. The difference was about **3.5 cm**, one cube height. Together with the wrist view, that gave the agent evidence that the cube had landed inside the bin.

The agent made the deposit in all three exploration runs in this batch, choosing actions as it went. The program it wrote afterward couldn’t deliver the cube in any of three test layouts. In a later batch, the agent itself succeeded in two of three runs and ran out of time on the third while carrying the cube.

### Depth estimation and segmentation

I’m giving the agent the same perception tools in MuJoCo and on the physical robot. Segmentation tells it which pixels belong to the toy. Depth estimation tells it how far away those points are. The tricky part is getting both answers at the edges of the toy, right where the fingers need to land.

I chose CDM for depth completion and NanoSAM for segmentation because both models can run directly on the robot’s NVIDIA Jetson Orin Nano Super.

With the physical robot parked, I asked a vision model where the gripper could take hold of a toy car. It marked the nose and the raised rear end. When I tried to turn those two pixels into positions the arm could reach, both came back empty. The depth camera had missed the very spots the model wanted to touch.

I’m using **CDM depth completion** to improve the depth maps from the RealSense cameras. CDM combines the color image with the raw depth readings to estimate distances where the camera left gaps. I’ve had good results near the edges of the car, where those gaps make it hard to position the fingers.

![Three views of the same side-on toy car, showing its color image, black gaps in raw D405 depth, and the continuous surface predicted by CDM-D405.](/assets/images/triskel-d405-car-depth.webp)

_From left to right, the panels show the car at 4.5 inches in color, the raw D405 depth, and the CDM-D405 estimate using both inputs. Yellow is closer, purple is farther, and black marks missing depth. Both depth panels use the same 80–240 mm scale._

To see how well CDM fills gaps, I hid 16 × 16 patches of valid D405 readings near the car’s outline. With the car 4.5 inches away, CDM-D405’s median absolute error was **1.6 mm**, compared with **2.4 mm** when I filled the gaps using nearby depth readings alone. That comparison is possible because I know the values I hid. At points the camera missed on its own, the true depth is still unknown.

For segmentation, I gave NanoSAM a box around a toy car or wooden cube in 11 images from the D435 and D405. The strip of floor under the car in the upper-left image is a good example of how a small error in the mask can mix floor measurements in with the toy’s depth readings.

![Eleven cropped RealSense views of the car and cube. Cyan NanoSAM masks follow both toys closely, with a strip of floor included beneath the car in the upper-left view.](/assets/images/triskel-nanosam.webp)

_Cyan shows NanoSAM’s mask and orange shows SlimSAM’s outline from the same box. Each score is the area shared by the two masks divided by the area covered by either one. The largest disagreement is under the near side-on car at upper left._

## Teleoperation & Control

I built the Quest interface with `vuer`. What works especially well is having live video from both cameras in the headset. I use the base camera to drive up to a toy, then watch the wrist view to line up the fingers.

With a Quest controller in each hand, I use the left thumbstick to drive the base forward or sideways and the right thumbstick to turn. Once I’m lined up with a toy, I reach with my right hand to position the gripper and rotate my wrist to angle the fingers. Holding A closes the fingers around the toy. Holding B opens them.

My right hand sets the position and orientation I want the gripper to reach. At 30 Hz, my operational-space controller uses `pink` to solve for the joint velocities that move the arm toward that pose. The physical robot and its MuJoCo digital twin use the same command and feedback messages over LCM.

The opening video runs at twice normal speed. On the left, the MuJoCo digital twin shows the joint commands as an orange ghost over the robot model. Blue marks the pose I’m asking the gripper to reach. You can see the gap between my command and the arm’s response as I move.

### Tuning the controller

I tuned the operational-space controller to improve how closely the gripper follows my hand. To make the same movement repeatable, I replaced the hand commands with a figure eight. The gripper has to round each lobe and pass through the center in two directions. I ran the pattern in the XY, XZ, and YZ planes at several settings.

![XY figure-eight paths and 3D position error over time. The commanded path closely follows the target, while the path reconstructed from joint feedback cuts inside both lobes.](/assets/images/triskel-figure-eight.webp)

_September 14, nominal XY figure eight. The upper plot shows displacement from the starting target with equal scales on both axes. The lower plot includes error along Z as well._

For the XY run above, the path predicted from the commanded joint angles was **0.42 mm RMS** from the target. When I reconstructed the path from the joint sensors, the error was **3.63 mm RMS**. The arm cut inside both lobes. Neither estimate captures flex in the arm or fingers.

> **Next experiment: gravity compensation.** I’d like to try motors with direct torque control so I can calculate the torque each joint needs to support the arm’s weight and apply it as a feedforward command. With gravity accounted for, I could tune the proportional–derivative (PD) loop’s bandwidth to track my commands more precisely, especially when the arm is fully extended.

## Hardware Design

I drew inspiration from the LeKiwi base and the Elrobot arm. I designed the mounting arrangement that brings them together, along with the gripper, electronics, and camera setup. Three omniwheels let me slide sideways to line up with a toy while keeping the arm pointed at it.

![My mobile manipulator on a wooden floor with its arm extended, a white wrist camera above the blue Fin Ray fingers, and a second camera between the decks of the base.](/assets/images/triskel-assembled.webp)

Seven Feetech servos move the arm. A separate servo drives the two jaws of my Fin Ray gripper. I wanted the same fingers to hold a flat-sided block and wrap around the curved body of a toy car.

<video playsinline loop muted preload="auto" poster="/assets/images/triskel-motion.webp" aria-label="The robot raises and extends its arm, then opens the blue gripper fingers while the base stays in place." data-autoplay-video>
  <source src="/assets/videos/triskel-motion.mp4" type="video/mp4" />
</video>

I fit the battery and power electronics between the wheel motors and mounted an NVIDIA Jetson Orin Nano Super on the robot for onboard compute. An Intel RealSense D435 provides color and depth from the base. A RealSense D405 on the wrist looks down between the fingers.
